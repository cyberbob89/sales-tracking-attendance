-- Add invitation_used_at column to mpp_applicants for tracking one-time link usage
ALTER TABLE public.mpp_applicants
ADD COLUMN IF NOT EXISTS invitation_used_at TIMESTAMPTZ;

