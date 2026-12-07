-- ==============================================================================
-- Migration: Add is_disabled flag to organizations (soft-disable without deleting)
-- Date: 2026-12-01
-- ==============================================================================

ALTER TABLE public.organizations
ADD COLUMN IF NOT EXISTS is_disabled BOOLEAN NOT NULL DEFAULT false;
