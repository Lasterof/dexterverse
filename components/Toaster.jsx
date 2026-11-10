'use client';

import React, { useEffect, useState } from 'react';

const EVENT = 'dexter-toast';

// toast('Ссылка скопирована') from anywhere on the client
export function toast(message) {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: String(message) }));
}

export default function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const onToast = (e) => {
      const id = Date.now() + Math.random();
      setItems((list) => [...list.slice(-2), { id, text: e.detail }]);
      setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 2600);
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    <div className="dx-toaster" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="dx-toast">{t.text}</div>
      ))}
    </div>
  );
}
