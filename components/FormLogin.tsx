"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import InputText from "./InputText";

export default function FormLogin() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();

    // Validasi Sisi Klien
    if (!username) {
      setErrorMsg("Username tidak boleh kosong!");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Kata sandi minimal harus 6 karakter!");
      return;
    }

    // Jika validasi lolos, pindah ke dasbor
    setErrorMsg("");
    router.push("/dashboard");
  };

  return (
    <form onSubmit={handleLogin} className="flex flex-col gap-1">
      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 mb-3 bg-rose-50 text-rose-700 text-sm font-medium rounded-xl border border-rose-200"
        >
          {errorMsg}
        </div>
      )}

      <InputText
        label="Username"
        type="text"
        id="username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
      />
      <InputText
        label="Kata Sandi"
        type="password"
        id="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      <button
        type="submit"
        className="mt-3 w-full bg-emerald-600 text-white font-bold py-2.5 px-4 rounded-xl shadow-xs hover:bg-emerald-700 active:scale-[0.99] transition-all cursor-pointer"
      >
        Masuk ke Dasbor
      </button>
    </form>
  );
}
