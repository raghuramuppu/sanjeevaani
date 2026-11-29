export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-8 p-6 text-center">
      <h1 className="text-4xl font-bold">नमस्ते</h1>
      <p className="text-2xl">आपकी आवाज़ से मदद</p>
      <button
        type="button"
        aria-label="बोलने के लिए दबाएँ"
        className="h-48 w-48 rounded-full bg-blue-700 text-6xl text-white shadow-lg"
      >
        🎤
      </button>
      <p className="text-xl">बोलने के लिए बटन दबाएँ</p>
      <p className="rounded bg-yellow-200 px-3 py-1 text-base">key not set — demo mode</p>
    </main>
  );
}
