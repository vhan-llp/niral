'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/client';
import { Mail, ArrowRight, KeyRound, CheckCircle2, ChevronLeft, Shield, Loader2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      setIsSent(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to send reset link');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="max-w-sm w-full space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-2">
            <img src="/niral-icon.png" alt="Niral" className="w-6 h-6 object-contain" />
            <img src="/niral-wordmark.png" alt="NIRAL" className="h-3.5 w-auto object-contain" />
          </Link>
          <Link
            href="/onboarding?mode=signin"
            className="inline-flex items-center space-x-1 text-xs font-medium text-[#5E6470] hover:text-[#0A0D14] transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>

        <div className="bg-white rounded-lg border border-[#E5E2DC] p-6 space-y-5">
          <div>
            <h1 className="text-lg font-semibold text-[#0A0D14] tracking-tight">Reset your password</h1>
            <p className="text-xs text-[#5E6470] mt-1">
              Enter your email and we&apos;ll send you a reset link.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-md bg-red-50 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {isSent ? (
            <div className="p-4 bg-emerald-50 rounded-md text-emerald-800 text-xs text-center space-y-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto" />
              <p className="font-medium text-sm">Reset instructions sent</p>
              <p className="text-emerald-700">Check your inbox for the reset link.</p>
              <div className="pt-1">
                <Link href="/onboarding?mode=signin" className="font-medium text-[#0A0D14] hover:underline">
                  Return to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#171B26] mb-1.5">Email address</label>
                <div className="relative flex items-center">
                  <Mail className="w-3.5 h-3.5 text-[#9AA2B1] absolute left-3 pointer-events-none" />
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-9 text-xs pl-9 pr-3 rounded-md border border-[#E7EAF0] focus:border-[#3659C9] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-9 rounded-md bg-[#0A0D14] hover:bg-[#1E2433] text-white text-xs font-medium transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isLoading ? 'Sending Link...' : 'Send Reset Link'}</span>
                {!isLoading && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
