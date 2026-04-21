"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { useAuth } from "@/app/contexts/AuthContext";

interface User {
  loginId: string;
  birthday: string;
  name: string;
  email: string;
}

export default function MyPage() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();
  const { logout } = useAuth();

  // 생년월일 포맷팅 함수
  const formatBirthday = (birthday: string) => {
    if (!birthday) return '';
    // YYYYMMDD 형식에서 YYYY년 MM월 DD일로 변환
    const year = birthday.substring(0, 4);
    const month = birthday.substring(4, 6);
    const day = birthday.substring(6, 8);
    return `${year}년 ${month}월 ${day}일`;
  };

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await api.get('/member');
        setUser(response.data.data);
      } catch (error: any) {
        console.error('사용자 정보 가져오기 실패:', error);
        setError('사용자 정보를 불러올 수 없습니다.');
        // 토큰이 없거나 유효하지 않으면 로그인 페이지로 리다이렉트
        if (error.response?.status === 401) {
          router.push('/auth/login');
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchUser();
  }, [router]);

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center">
        <div className="text-white text-xl">로딩 중...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center p-4">
        <div className="bg-red-600 text-white p-4 rounded-lg text-center">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800">
      <main className="flex min-h-screen flex-col items-center justify-center p-24">
        <div className="bg-gray-800 p-8 rounded-lg shadow-lg w-full max-w-md text-center">
          <h1 className="text-3xl font-bold text-white mb-8">마이페이지</h1>

          {user && (
            <div className="space-y-4 mb-8">
              <div className="bg-gray-700 p-4 rounded-lg">
                <h2 className="text-lg font-semibold text-white mb-2">사용자 정보</h2>
                <p className="text-gray-300"><strong>이름:</strong> {user.name}</p>
                <p className="text-gray-300"><strong>아이디:</strong> {user.loginId}</p>
                <p className="text-gray-300"><strong>이메일:</strong> {user.email}</p>
                <p className="text-gray-300"><strong>생년월일:</strong> {formatBirthday(user.birthday)}</p>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => router.push('/mypage/edit')}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-3 rounded-lg transition duration-200 text-sm"
                >
                  회원 정보 수정
                </button>

                <button
                  onClick={() => router.push('/mypage/password')}
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-semibold py-2 px-3 rounded-lg transition duration-200 text-sm"
                >
                  비밀번호 변경
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}