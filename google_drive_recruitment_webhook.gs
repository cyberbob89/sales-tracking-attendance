/**
 * GOOGLE APPS SCRIPT: SALES TRACKING & RECRUITMENT GDRIVE INTEGRATION
 * Akun Pemilik: bob.bobs8919@gmail.com
 * 
 * CARA PEMASANGAN (HANYA 1 MENIT):
 * 1. Buka browser dan login ke akun Google: bob.bobs8919@gmail.com
 * 2. Buka https://script.google.com lalu klik "New Project" (Proyek Baru)
 * 3. Hapus kode default (myFunction), lalu Paste (Tempel) seluruh kode di bawah ini.
 * 4. Beri nama proyek: "Sales Tracking GDrive Webhook"
 * 5. Klik tombol "Deploy" (di kanan atas) -> "New deployment" (Terapkan baru)
 * 6. Klik ikon gerigi (Select type) -> pilih "Web app"
 * 7. Isi:
 *    - Description: "Upload Berkas Pelamar"
 *    - Execute as: "Me (bob.bobs8919@gmail.com)"
 *    - Who has access: "Anyone" (Siapa saja)  <-- PENTING agar backend bisa kirim file
 * 8. Klik "Deploy" -> Berikan izin (Review Permissions) -> Pilih akun Bob -> Advanced -> Go to Sales Tracking (unsafe) -> Allow.
 * 9. Salin "Web app URL" (contoh: https://script.google.com/macros/s/AKfycb.../exec)
 * 10. Masukkan ke file .env di project:
 *     GDRIVE_WEBHOOK_URL=https://script.google.com/macros/s/AKfycb.../exec
 */

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return ContentService.createTextOutput(JSON.stringify({
        success: false,
        error: "Tidak ada data yang dikirimkan (payload kosong)."
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var data = JSON.parse(e.postData.contents);
    var applicantName = (data.applicant_name || "Pelamar").trim();
    var phone = (data.phone || "08").trim();

    var rootFolderName = "Sales Tracking";
    var subFolderName = "Recruitment";
    var applicantFolderName = applicantName + " - " + phone;

    // 1. Cari atau buat folder utama "Sales Tracking"
    var rootFolder = getOrCreateFolder(DriveApp.getRootFolder(), rootFolderName);

    // 2. Cari atau buat subfolder "Recruitment" di dalam "Sales Tracking"
    var recruitFolder = getOrCreateFolder(rootFolder, subFolderName);

    // 3. Cari atau buat subfolder spesifik pelamar: "[Nama] - [No HP]"
    var applicantFolder = getOrCreateFolder(recruitFolder, applicantFolderName);
    
    // Berikan izin view agar berkas dapat ditinjau via tautan
    try {
      applicantFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      Logger.log("Sharing folder error: " + shareErr);
    }

    var resultFiles = {};
    var files = data.files || [];

    for (var i = 0; i < files.length; i++) {
      var item = files[i];
      if (item && item.base64) {
        var base64Data = item.base64;
        if (base64Data.indexOf("base64,") > -1) {
          base64Data = base64Data.split("base64,")[1];
        }

        var decoded = Utilities.base64Decode(base64Data);
        var mimeType = item.mime_type || "application/octet-stream";
        var fileName = item.name || (item.key + ".dat");

        var blob = Utilities.newBlob(decoded, mimeType, fileName);
        
        // Cek jika file dengan nama sama sudah ada, hapus dulu agar di-overwrite
        var existing = applicantFolder.getFilesByName(fileName);
        while (existing.hasNext()) {
          var oldFile = existing.next();
          oldFile.setTrashed(true);
        }

        var newFile = applicantFolder.createFile(blob);
        try {
          newFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        } catch (shareErr2) {}

        resultFiles[item.key] = {
          file_id: newFile.getId(),
          name: newFile.getName(),
          url: newFile.getUrl(), // Link resmi Google Drive viewer
          download_url: "https://drive.google.com/uc?export=download&id=" + newFile.getId()
        };
      }
    }

    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      folder_url: applicantFolder.getUrl(),
      applicant_folder_name: applicantFolderName,
      files: resultFiles
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({
    status: "online",
    service: "Sales Tracking & Recruitment Google Drive Webhook",
    target_account: "bob.bobs8919@gmail.com",
    folder_structure: "Sales Tracking / Recruitment / [Nama] - [No HP]"
  })).setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateFolder(parent, name) {
  var folders = parent.getFoldersByName(name);
  if (folders.hasNext()) {
    return folders.next();
  }
  return parent.createFolder(name);
}

