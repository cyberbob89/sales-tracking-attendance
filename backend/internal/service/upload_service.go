package service

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/joho/godotenv"
	"github.com/salestracking/backend/config"
)

type FileUploadItem struct {
	Key      string `json:"key"` // "ktp", "selfie", "cv", "education"
	Name     string `json:"name"`
	MimeType string `json:"mime_type"`
	Base64   string `json:"base64"`
}

type UploadFileResult struct {
	URL         string `json:"url"`
	DownloadURL string `json:"download_url,omitempty"`
	FileID      string `json:"file_id,omitempty"`
	Source      string `json:"source"` // "gdrive" or "local"
}

type DocumentsUploadResponse struct {
	Success   bool                        `json:"success"`
	Error     string                      `json:"error,omitempty"`
	FolderURL string                      `json:"folder_url,omitempty"`
	Files     map[string]UploadFileResult `json:"files"`
}

type UploadService interface {
	SaveApplicantDocuments(applicantName, phone string, files []FileUploadItem, publicBaseURL string) (*DocumentsUploadResponse, error)
}

type uploadService struct {
	cfg *config.Config
}

func NewUploadService(cfg *config.Config) UploadService {
	return &uploadService{cfg: cfg}
}

func sanitizeFolderName(s string) string {
	reg := regexp.MustCompile(`[^a-zA-Z0-9 _-]+`)
	cleaned := reg.ReplaceAllString(s, "")
	cleaned = strings.TrimSpace(cleaned)
	if cleaned == "" {
		cleaned = "Pelamar"
	}
	return cleaned
}

func (s *uploadService) SaveApplicantDocuments(applicantName, phone string, files []FileUploadItem, publicBaseURL string) (*DocumentsUploadResponse, error) {
	// Dynamically reload .env for real-time config changes
	_ = godotenv.Overload("../.env")
	_ = godotenv.Overload(".env")

	sanitizedName := sanitizeFolderName(applicantName)
	sanitizedPhone := sanitizeFolderName(phone)
	folderName := fmt.Sprintf("%s - %s", sanitizedName, sanitizedPhone)

	// Determine public base URL for serving local files
	if publicBaseURL == "" {
		publicBaseURL = os.Getenv("APP_PUBLIC_URL")
		if publicBaseURL == "" {
			publicBaseURL = "http://192.168.0.108:8080"
		}
	}
	publicBaseURL = strings.TrimSuffix(publicBaseURL, "/")

	// Ensure port 8080 is used for API backend uploads
	if !strings.Contains(publicBaseURL, ":8080") && strings.Contains(publicBaseURL, ":5173") {
		publicBaseURL = strings.Replace(publicBaseURL, ":5173", ":8080", 1)
	}

	// 1. Create local disk directory ./uploads/recruitment/[FolderName]
	localUploadDir := filepath.Join(".", "uploads", "recruitment", folderName)
	if err := os.MkdirAll(localUploadDir, 0755); err != nil {
		return nil, fmt.Errorf("Gagal membuat direktori lokal berkas pelamar: %w", err)
	}

	resultMap := make(map[string]UploadFileResult)
	localSavedFiles := make(map[string]string)

	// 2. Save each file to local disk
	for _, f := range files {
		if f.Base64 == "" {
			continue
		}

		cleanBase64 := f.Base64
		if idx := strings.Index(cleanBase64, ";base64,"); idx != -1 {
			cleanBase64 = cleanBase64[idx+8:]
		}

		decoded, err := base64.StdEncoding.DecodeString(cleanBase64)
		if err != nil {
			continue
		}

		ext := ".dat"
		if strings.Contains(f.MimeType, "pdf") {
			ext = ".pdf"
		} else if strings.Contains(f.MimeType, "png") {
			ext = ".png"
		} else if strings.Contains(f.MimeType, "jpeg") || strings.Contains(f.MimeType, "jpg") {
			ext = ".jpg"
		}

		filename := f.Name
		if filename == "" {
			filename = fmt.Sprintf("%s_%s%s", f.Key, sanitizedName, ext)
		}

		localFilePath := filepath.Join(localUploadDir, filename)
		if err := os.WriteFile(localFilePath, decoded, 0644); err != nil {
			continue
		}

		localSavedFiles[f.Key] = localFilePath
		fileURL := fmt.Sprintf("%s/uploads/recruitment/%s/%s", publicBaseURL, folderName, filename)
		resultMap[f.Key] = UploadFileResult{
			URL:         fileURL,
			DownloadURL: fileURL,
			Source:      "local",
		}
	}

	folderURL := fmt.Sprintf("https://drive.google.com/drive/search?q=%s", sanitizedName)

	// 3. Sync to Google Drive via CLI (bob.bobs8919@gmail.com)
	if gdriveFolder, gdriveFiles, ok := s.syncToGoogleDriveCLI(folderName, localSavedFiles); ok {
		folderURL = gdriveFolder
		for k, v := range gdriveFiles {
			resultMap[k] = v
		}
	} else {
		// Fallback: Sync to Google Drive via Google Apps Script Webhook if configured
		gdriveWebhookURL := os.Getenv("GDRIVE_WEBHOOK_URL")
		if gdriveWebhookURL != "" {
			payloadData := map[string]interface{}{
				"applicant_name": applicantName,
				"phone":          phone,
				"files":          files,
			}

			payloadBytes, err := json.Marshal(payloadData)
			if err == nil {
				client := &http.Client{Timeout: 45 * time.Second}
				resp, err := client.Post(gdriveWebhookURL, "application/json", bytes.NewBuffer(payloadBytes))
				if err == nil {
					defer resp.Body.Close()
					bodyBytes, _ := io.ReadAll(resp.Body)

					var gdriveResp struct {
						Success   bool   `json:"success"`
						FolderURL string `json:"folder_url"`
						Files     map[string]struct {
							URL         string `json:"url"`
							DownloadURL string `json:"download_url"`
							FileID      string `json:"file_id"`
						} `json:"files"`
					}

					if err := json.Unmarshal(bodyBytes, &gdriveResp); err == nil && gdriveResp.Success {
						folderURL = gdriveResp.FolderURL
						for k, v := range gdriveResp.Files {
							resultMap[k] = UploadFileResult{
								URL:         v.URL,
								DownloadURL: v.DownloadURL,
								FileID:      v.FileID,
								Source:      "gdrive",
							}
						}
					}
				}
			}
		}
	}

	return &DocumentsUploadResponse{
		Success:   true,
		FolderURL: folderURL,
		Files:     resultMap,
	}, nil
}

func (s *uploadService) syncToGoogleDriveCLI(folderName string, localSavedFiles map[string]string) (string, map[string]UploadFileResult, bool) {
	if len(localSavedFiles) == 0 {
		return "", nil, false
	}

	gdriveBin := "gdrive"
	if _, err := exec.LookPath("gdrive"); err != nil {
		altPath := "/Users/macbook/.gemini/antigravity/bin/gdrive"
		if _, err := os.Stat(altPath); err == nil {
			gdriveBin = altPath
		} else {
			return "", nil, false
		}
	}

	parentFolderID := os.Getenv("GDRIVE_RECRUITMENT_FOLDER_ID")
	if parentFolderID == "" {
		parentFolderID = "1ZuzxbizYurPF-bZx0CRd0TQqMtNt8YwP" // Recruitment folder ID
	}

	// 1. Check if applicant folder already exists under Recruitment
	var applicantFolderID string
	cmdList := exec.Command(gdriveBin, "readonly", "ls", parentFolderID, "--json")
	outList, err := cmdList.Output()
	if err == nil {
		var items []struct {
			ID   string `json:"id"`
			Name string `json:"name"`
		}
		if json.Unmarshal(outList, &items) == nil {
			for _, it := range items {
				if it.Name == folderName {
					applicantFolderID = it.ID
					break
				}
			}
		}
	}

	// 2. If applicant folder does not exist, create it
	if applicantFolderID == "" {
		cmdMkdir := exec.Command(gdriveBin, "mutate", "mkdir", folderName, "--parent", parentFolderID)
		outMkdir, err := cmdMkdir.CombinedOutput()
		if err != nil {
			return "", nil, false
		}
		reg := regexp.MustCompile(`\(ID:\s*([a-zA-Z0-9_-]+)\)`)
		match := reg.FindStringSubmatch(string(outMkdir))
		if len(match) > 1 {
			applicantFolderID = match[1]
		} else {
			return "", nil, false
		}

		// Set share permission so files can be opened by anyone with link
		_ = exec.Command(gdriveBin, "mutate", "share", applicantFolderID, "--type", "anyone", "--role", "reader").Run()
	}

	// 3. Upload each saved file into the applicant folder
	resultFiles := make(map[string]UploadFileResult)
	regFileID := regexp.MustCompile(`\(ID:\s*([a-zA-Z0-9_-]+)\)`)

	for key, localPath := range localSavedFiles {
		cmdUpload := exec.Command(gdriveBin, "mutate", "upload", localPath, "--parent", applicantFolderID)
		outUpload, err := cmdUpload.CombinedOutput()
		if err == nil {
			match := regFileID.FindStringSubmatch(string(outUpload))
			if len(match) > 1 {
				fileID := match[1]
				_ = exec.Command(gdriveBin, "mutate", "share", fileID, "--type", "anyone", "--role", "reader").Run()
				resultFiles[key] = UploadFileResult{
					URL:         fmt.Sprintf("https://drive.google.com/file/d/%s/view?usp=drivesdk", fileID),
					DownloadURL: fmt.Sprintf("https://drive.google.com/uc?export=download&id=%s", fileID),
					FileID:      fileID,
					Source:      "gdrive",
				}
			}
		}
	}

	folderURL := fmt.Sprintf("https://drive.google.com/drive/folders/%s", applicantFolderID)
	return folderURL, resultFiles, true
}

