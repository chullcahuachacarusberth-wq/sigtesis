import { useEffect } from "react";
import { CheckCircle2, X, AlertCircle } from "lucide-react";

export function Toast({ msg, type = "success", onClose }: {
  msg: string; type?: "success" | "error"; onClose: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-4 fade-in duration-300">
      <div className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl text-white ${
        type === "success" ? "bg-emerald-600" : "bg-red-600"
      }`}>
        {type === "success" ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
        <span className="text-sm font-medium">{msg}</span>
        <button onClick={onClose} className="ml-2 text-white/70 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}