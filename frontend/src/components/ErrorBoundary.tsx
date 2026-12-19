import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props { children: ReactNode; }
interface State { hasError: boolean; }

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = { hasError: false };

  static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Error capturado por Boundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="text-center p-8 bg-white rounded-3xl shadow-xl max-w-md">
            <h2 className="text-2xl font-bold text-[#0B1D3A] mb-4">Algo salió mal</h2>
            <p className="text-slate-500 mb-6">El sistema encontró un error inesperado. Por favor, recarga la página.</p>
            <button onClick={() => window.location.reload()} className="bg-[#0B1D3A] text-white px-6 py-3 rounded-xl font-bold">
              Recargar Sistema
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}