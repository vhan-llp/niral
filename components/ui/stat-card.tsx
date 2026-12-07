'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Skeleton } from './skeleton';

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  href?: string;
  loading?: boolean;
  valueClassName?: string;
}

export function StatCard({
  label,
  value,
  subtext,
  href,
  loading = false,
  valueClassName = 'text-[#171B26]',
}: StatCardProps) {
  const content = (
    <>
      <div className="text-xs font-medium text-[#697386]">{label}</div>
      {loading ? (
        <Skeleton className="h-7 w-24 my-1.5" />
      ) : (
        <div className={`text-2xl font-semibold tracking-tight tabular-nums mt-1.5 ${valueClassName}`}>
          {value}
        </div>
      )}
      {subtext && (
        <div className="text-xs text-[#697386] mt-1.5 flex items-center justify-between gap-2">
          {subtext}
        </div>
      )}
    </>
  );

  if (href) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
      >
        <Link
          href={href}
          className="group block bg-white rounded-lg border border-[#E7EAF0] p-4 hover:border-[#C7D0DF] transition-colors"
        >
          {content}
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="bg-white rounded-lg border border-[#E7EAF0] p-4"
    >
      {content}
    </motion.div>
  );
}
