"use client";

import React, { useState } from "react";
import { BookOpen, FileText } from "lucide-react";

export interface DocFileItem {
  filename: string;
  title: string;
  content: string;
}

export default function DocsViewerClient({ docs }: { docs: DocFileItem[] }) {
  const [selected, setSelected] = useState(docs[0]?.filename || "README.md");
  const current = docs.find((d) => d.filename === selected) ?? docs[0];

  return (
    <div className="space-y-6">
      <div className="eyvan-glass-dark rounded-3xl p-6 text-white">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
          <BookOpen className="w-4 h-4" />
          <span>مستندات تحلیلی و معماری سیستم (پوشه docs/)</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold mt-1">
          نقشه ذهنی، جریان‌ها، ماشین وضعیت، دیتابیس و مدل تهدید امنیتی
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-teal-100">
          تمامی ۹ فایل تحلیلی که برای معماری این پلتفرم طراحی شدند در این بخش نیز قابل مطالعه هستند.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {docs.map((d) => (
            <button
              key={d.filename}
              type="button"
              onClick={() => setSelected(d.filename)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                selected === d.filename
                  ? "bg-amber-400 text-slate-950 shadow-md"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{d.title}</span>
            </button>
          ))}
        </div>
      </div>

      {current && (
        <div className="eyvan-glass rounded-3xl p-6 sm:p-8">
          <div className="flex items-center justify-between border-b border-teal-900/15 pb-3 mb-4">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B4F5F]">
              {current.title}
            </h2>
            <span className="font-mono text-xs bg-teal-950/10 text-teal-900 px-3 py-1 rounded-lg">
              docs/{current.filename}
            </span>
          </div>
          <pre className="whitespace-pre-wrap break-words text-xs sm:text-sm leading-7 text-slate-800 font-sans">
            {current.content}
          </pre>
        </div>
      )}
    </div>
  );
}
