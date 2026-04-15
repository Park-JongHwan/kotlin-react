"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";

interface User {
  loginId: string;
  birthday: string;
  name: string;
  email: string;
  gender: string;
}

export default function EditProfile() {
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [birthday, setBirthday] = useState("");
  const [gender, setGender] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const normalizeBirthday = (value: string) => {
    if (!value) return "";
    if (value.includes("-")) return value;
    if (value.length === 8) {
      return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
    }
    return value;
  };

  const normalizeGender = (value: string) => {
    if (!value) return "";
    const normalized = value.toString().trim();
    if (normalized === "MAN" || normalized === "WOMAN") return normalized;
    if (normalized === "남자" || normalized.toLowerCase() === "male" || normalized === "M") return "MAN";
    if (normalized === "여자" || normalized.toLowerCase() === "female" || normalized === "F") return "WOMAN";
    return normalized;
  };

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await api.get('/member');
        const data = response.data.data;
        setUser(data);
        setName(data.name || "");
        setEmail(data.email || "");
        setBirthday(normalizeBirthday(data.birthday || ""));
        setGender(normalizeGender(data.gender || ""));
      } catch (error: any) {
        console.error('사용자 정보 가져오기 실패:', error);
        setError('사용자 정보를 불러올 수 없습니다.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchUser();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name || !email || !birthday || !gender) {
      alert('모든 항목을 입력해 주세요.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: Record<string, string> = {
        name,
        email,
        birthday,
        gender,
      };

      await api.patch('/member', payload);
      alert('회원 정보가 수정되었습니다.');
      router.push('/mypage');
    } catch (error: any) {
      console.error('회원 정보 수정 실패:', error);
      alert(error.response?.data?.message || '회원 정보 수정에 실패했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center">
        <div className="text-white text-xl">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center p-4">
      <div className="bg-gray-800 p-8 rounded-lg shadow-lg w-full max-w-md">
        <h1 className="text-3xl font-bold text-white text-center mb-8">회원 정보 수정</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="loginId" className="block text-sm font-medium text-gray-300 mb-2">
              아이디
            </label>
            <input
              type="text"
              id="loginId"
              value={user?.loginId || ""}
              disabled
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-gray-300 cursor-not-allowed"
            />
          </div>

          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-2">
              이름
            </label>
            <input
              type="text"
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="이름을 입력하세요"
              required
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-2">
              이메일
            </label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="이메일을 입력하세요"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              성별
            </label>
            <div className="flex gap-6 mb-4">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="gender"
                  value="MAN"
                  checked={gender === "MAN"}
                  onChange={(e) => setGender(e.target.value)}
                  className="h-4 w-4 text-blue-500 focus:ring-blue-500"
                  required
                />
                <span className="text-gray-300">남자</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="gender"
                  value="WOMAN"
                  checked={gender === "WOMAN"}
                  onChange={(e) => setGender(e.target.value)}
                  className="h-4 w-4 text-blue-500 focus:ring-blue-500"
                  required
                />
                <span className="text-gray-300">여자</span>
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="birthday" className="block text-sm font-medium text-gray-300 mb-2">
              생년월일
            </label>
            <input
              type="date"
              id="birthday"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white font-semibold py-3 px-4 rounded-lg transition duration-200"
          >
            {isSubmitting ? '수정 중...' : '정보 수정'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => router.push('/mypage')}
            className="text-gray-300 hover:text-white"
          >
            마이페이지로 돌아가기
          </button>
        </div>
      </div>
    </div>
  );
}
