-- Add QUIZ value to FileUsage enum for tracking Quiz Section and Question images
ALTER TYPE "FileUsage" ADD VALUE IF NOT EXISTS 'QUIZ';
