export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800">
      <main className="flex min-h-screen flex-col items-center justify-center p-24">
        <div className="text-center max-w-2xl">
          <h1 className="text-5xl font-bold text-white mb-6">
            Welcome to My Website
          </h1>
          <p className="text-gray-300 text-xl mb-12">
            이것은 Next.js App Router를 사용한 다중 페이지 웹사이트입니다.
          </p>
        </div>
      </main>
    </div>
  );
}
