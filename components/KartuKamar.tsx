interface KamarProps {
  kamar: {
    id: number;
    nama: string;
    ukuran: string;
    harga: number;
    fasilitas: string;
    tersedia: boolean;
  };
}

export default function KartuKamar({ kamar }: KamarProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col">
      <div className="p-6 grow flex flex-col">
        <div className="flex justify-between items-start gap-2 mb-3">
          <h3 className="text-lg font-bold text-slate-900">{kamar.nama}</h3>
          <span
            className={`text-xs px-2.5 py-1 rounded-full font-bold ring-1 ring-inset ${
              kamar.tersedia
                ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                : "bg-rose-50 text-rose-700 ring-rose-600/20"
            }`}
          >
            {kamar.tersedia ? "Tersedia" : "Penuh"}
          </span>
        </div>
        <p className="text-xs font-medium text-slate-500 mb-3 flex items-center gap-1.5">
          <span aria-hidden="true">📐</span> Ukuran: {kamar.ukuran}
        </p>
        <p className="text-slate-600 mb-6 text-sm leading-relaxed">{kamar.fasilitas}</p>
        <div className="mt-auto">
          <p className="text-2xl font-extrabold text-emerald-700">
            Rp {kamar.harga.toLocaleString("id-ID")}
            <span className="text-xs font-normal text-slate-500"> / bulan</span>
          </p>
        </div>
      </div>
      <div className="p-4 border-t border-slate-100 bg-slate-50/70">
        <button
          disabled={!kamar.tersedia}
          className={`w-full py-2.5 rounded-xl text-sm font-bold transition-colors ${
            kamar.tersedia
              ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs cursor-pointer"
              : "bg-slate-200 text-slate-400 cursor-not-allowed"
          }`}
        >
          {kamar.tersedia ? "Pesan via WhatsApp" : "Kamar Penuh"}
        </button>
      </div>
    </div>
  );
}
