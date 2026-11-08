'use client';

import React from 'react';
import { X, BookOpen, ShieldAlert, CheckCircle, Skull } from 'lucide-react';
import { HARRYS_CODE } from '@/data/dexterExtra';

export default function HarrysCodeModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-2xl bg-[#101f26] border border-[#e50938]/40 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-[#e50938]/20 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#9aabb3] hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#e50938]/20 border border-[#e50938]/40 flex items-center justify-center text-[#ff2a55]">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-[900] text-white dexter-font">
              КОДЕКС ГАРРИ МОРГАНА
            </h3>
            <p className="text-xs text-[#9aabb3]">
              Правила выживания и охоты, оставленные приемным отцом Декстеру
            </p>
          </div>
        </div>

        {/* Rules List */}
        <div className="space-y-4">
          {HARRYS_CODE.map((rule) => (
            <div
              key={rule.number}
              className="p-4 rounded-2xl bg-[#172932] border border-white/[0.06] hover:border-[#e50938]/40 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#e50938] text-white text-xs font-black flex items-center justify-center">
                    {rule.number}
                  </span>
                  <h4 className="text-sm font-bold text-white">
                    {rule.title}
                  </h4>
                </div>
                <span className="text-[11px] font-semibold text-[#9aabb3] italic hidden sm:block">
                  «{rule.original}»
                </span>
              </div>
              <p className="text-xs text-[#bfcdd3] leading-relaxed pl-8">
                {rule.description}
              </p>
            </div>
          ))}
        </div>

        {/* Footer Quote */}
        <div className="mt-6 pt-5 border-t border-white/[0.08] text-center">
          <p className="text-xs text-[#9aabb3] italic">
            «Я не могу изменить то, кто я есть. Но Гарри научил меня направлять это на тех, кто заслуживает смерти.»
          </p>
          <span className="block text-[11px] font-bold text-[#e50938] mt-1">
            — Декстер Морган
          </span>
        </div>

      </div>
    </div>
  );
}
