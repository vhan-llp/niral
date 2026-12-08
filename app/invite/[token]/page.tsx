'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { CRMService } from '../../../lib/services/crm-service';
import {
  Mail,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Building2,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';

export default function InviteAcceptancePage() {
  const params = useParams();
  const token = params.token as string;
  const { currentUser, refreshWorkspace, switchOrganization } = useWorkspace();
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successOrgId, setSuccessOrgId] = useState<string | null>(null);

  const handleAccept = async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const { organizationId } = await CRMService.acceptInvitation(token, currentUser.id);
      setSuccessOrgId(organizationId);
      await refreshWorkspace();
      setTimeout(async () => {
        await switchOrganization(organizationId);
        router.push('/crm/dashboard');
      }, 1500);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to accept invitation');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] flex flex-col">
      <div className="flex-1 flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white rounded-lg border border-[#E5E2DC] p-7 text-center">
          <img
            src="/niral-icon.png"
            alt="Niral"
            className="w-12 h-12 object-contain mx-auto mb-2"
          />
          <img
            src="/niral-wordmark.png"
            alt="NIRAL"
            className="h-4 w-auto object-contain mx-auto mb-3"
          />
          <p className="text-xs text-[#5E6470] mt-1">
            You have received an invitation to join a workspace on Niral.
          </p>

          <div className="my-5 p-3.5 bg-[#F4F1EA] border border-[#E5E2DC] rounded-md text-left text-xs space-y-2">
            <div className="flex items-center justify-between text-[#5E6470]">
              <span>Token</span>
              <span className="font-mono text-[#0A0D14]">{token.substring(0, 16)}...</span>
            </div>
            <div className="flex items-center justify-between text-[#5E6470]">
              <span>Signed In As</span>
              <span className="font-medium text-[#0A0D14]">{currentUser?.email || 'Not signed in'}</span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-start space-x-2 text-left mb-4">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successOrgId ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center justify-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Invitation Accepted! Redirecting to workspace...</span>
            </div>
          ) : !currentUser ? (
            <div className="space-y-3">
              <p className="text-xs text-[#5E6470] mb-2">
                Please sign in or create an account with your invited email address to join this workspace.
              </p>
              <button
                onClick={() => router.push(`/onboarding?mode=signin&redirect=${encodeURIComponent(`/invite/${token}`)}`)}
                className="w-full inline-flex items-center justify-center space-x-2 py-2.5 px-4 rounded-md bg-[#0A0D14] hover:bg-[#1E2433] text-white font-medium text-xs transition-colors cursor-pointer"
              >
                <span>Sign In or Sign Up to Accept</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                onClick={handleAccept}
                disabled={isLoading}
                className="w-full inline-flex items-center justify-center space-x-2 py-2.5 px-4 rounded-md bg-[#0A0D14] hover:bg-[#1E2433] text-white font-medium text-xs transition-colors cursor-pointer"
              >
                <span>{isLoading ? 'Verifying & Joining...' : 'Accept Invitation & Enter Workspace'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => router.push('/apps')}
                className="w-full py-2 text-xs font-medium text-[#5E6470] hover:text-[#0A0D14] cursor-pointer"
              >
                Decline or Return to App
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

