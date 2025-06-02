// src/components/Loading.tsx
export default function Loading() {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-rose-50 to-rose-100 p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rose-500 mx-auto"></div>
          <p className="mt-4 text-rose-800/70">Chargement en cours...</p>
        </div>
      </div>
    );
  }