'use client';

import React from 'react';
import { BookOpen } from 'lucide-react';
import Modal from '@/components/Modal';
import { HARRYS_CODE } from '@/data/dexterExtra';

export default function HarrysCodeModal({ isOpen, onClose }) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="harrys-code-title"
      className="max-w-2xl bg-ink-raised border border-blood/40 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-blood/20"
    >
      <div className="flex items-center gap-3 mb-6 pr-12">
        <div className="w-12 h-12 shrink-0 rounded-2xl bg-blood/20 border border-blood/40 grid place-items-center text-blood-text">
          <BookOpen className="w-6 h-6" />
        </div>
        <div>
          <h2 id="harrys-code-title" className="font-display text-3xl sm:text-4xl leading-none text-white">
            Кодекс Гарри Моргана
          </h2>
          <p className="text-[13px] text-muted mt-1">
            Правила выживания и охоты, оставленные приёмным отцом Декстеру
          </p>
        </div>
      </div>

      <ol className="space-y-3">
        {HARRYS_CODE.map((rule) => (
          <li key={rule.number} className="p-4 rounded-2xl bg-surface border border-white/[0.06]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 shrink-0 rounded-lg bg-blood text-white text-xs font-black grid place-items-center" aria-hidden="true">
                  {rule.number}
                </span>
                <h3 className="text-[15px] font-bold text-white">{rule.title}</h3>
              </div>
              <span lang="en" className="text-xs font-semibold text-muted italic hidden sm:block">«{rule.original}»</span>
            </div>
            <p className="text-[13px] text-body leading-relaxed pl-[34px]">{rule.description}</p>
          </li>
        ))}
      </ol>

      <figure className="mt-6 pt-5 border-t border-white/[0.08] text-center">
        <blockquote className="text-[13px] text-muted italic">
          «Я не могу изменить то, кто я есть. Но Гарри научил меня направлять это на тех, кто заслуживает смерти.»
        </blockquote>
        <figcaption className="text-xs font-bold text-blood-text mt-1">— Декстер Морган</figcaption>
      </figure>
    </Modal>
  );
}
