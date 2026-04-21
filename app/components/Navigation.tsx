"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";

export default function Navigation() {
  const { isLoggedIn, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <nav className="bg-gray-950 border-b border-gray-800">
      <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
        <Link href="/" className="text-2xl font-bold text-white hover:text-gray-300">
          MyWebsite
        </Link>
        <ul className="flex gap-8">
          <li>
            <Link href="/" className="text-gray-300 hover:text-white transition">
              Home
            </Link>
          </li>
          <li>
            <Link href="/kanban" className="text-gray-300 hover:text-white transition">
              Kanban
            </Link>
          </li>
          
          {isLoggedIn ? (
            <>
              <li>
                <Link href="/mypage" className="text-gray-300 hover:text-white transition">
                  마이페이지
                </Link>
              </li>
              <li>
                <button
                  onClick={handleLogout}
                  className="text-gray-300 hover:text-white transition cursor-pointer bg-none border-none p-0 font-normal"
                >
                  로그아웃
                </button>
              </li>
            </>
          ) : (
            <>
              <li>
                <Link href="/auth/login" className="text-gray-300 hover:text-white transition">
                  로그인
                </Link>
              </li>
              <li>
                <Link href="/auth/signup" className="text-gray-300 hover:text-white transition">
                  회원가입
                </Link>
              </li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}
