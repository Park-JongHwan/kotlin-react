This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Spring Boot API 통신 설정

이 프로젝트는 Spring Boot 백엔드와 REST API로 통신하도록 설정되어 있습니다.

### 환경 변수 설정

`.env.local` 파일에 다음 변수를 설정하세요:

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080/api
```

### Spring Boot 백엔드 설정

Spring Boot에서 CORS를 허용하려면 다음 중 하나를 설정하세요:

#### 1. 컨트롤러에 @CrossOrigin 어노테이션 추가

```java
@RestController
@CrossOrigin(origins = "http://localhost:3000")
public class AuthController {
    // ...
}
```

#### 2. WebMvcConfigurer 구현

```java
@Configuration
public class WebConfig implements WebMvcConfigurer {
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://localhost:3000")
                .allowedMethods("GET", "POST", "PUT", "DELETE")
                .allowedHeaders("*")
                .allowCredentials(true);
    }
}
```

### API 엔드포인트 예시

- `POST /api/member/login` - 로그인
- `POST /api/member/signup` - 회원가입

회원가입 요청 형식:
```json
{
  "loginId": "사용자아이디",
  "name": "사용자 이름",
  "email": "user@example.com",
  "password": "비밀번호",
  "gender": "남자" | "여자",
  "birthYear": "1990",
  "birthMonth": "5",
  "birthDay": "15"
}
```

응답 형식:
```json
{
  "token": "jwt-token-here",
  "message": "성공 메시지"
}
```

사용자 정보 응답 형식:
```json
{
  "name": "사용자 이름",
  "email": "user@example.com"
}
```

- `PUT /api/member/password` - 비밀번호 변경 (인증 필요)

비밀번호 변경 요청 형식:
```json
{
  "currentPassword": "현재비밀번호",
  "newPassword": "새비밀번호"
}
```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
