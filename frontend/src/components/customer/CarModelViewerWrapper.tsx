"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const CarModelViewer = dynamic(() => import("./CarModelViewer"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center">
      <Loader2 size={28} className="text-amber-400/60 animate-spin" />
    </div>
  ),
});

export default function CarModelViewerWrapper() {
  return <CarModelViewer />;
}
