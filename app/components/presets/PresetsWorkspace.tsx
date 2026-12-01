"use client";

import React from "react";

export default function PresetsWorkspace() {
  return (
    <div className="panel-card overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <iframe
        src="/preset-editor/index.html"
        title="장비 판매 프리셋"
        className="w-full border-0 block"
        style={{ height: "calc(100vh - 135px)", minHeight: "760px" }}
      />
    </div>
  );
}
