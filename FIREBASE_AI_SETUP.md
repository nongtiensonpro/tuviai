# Firebase AI Logic cho chế độ luận giải miễn phí

Ứng dụng vẫn là web tĩnh 100% (Astro static + GitHub Pages). Chế độ miễn phí gọi Gemini qua **Firebase AI Logic**; không có Gemini API Key trong mã nguồn hay bundle trình duyệt.

## 1. Firebase Console

Project mặc định: `tuviai-1301e` (cấu hình public nằm trong `src/config/firebase.ts`, có thể ghi đè bằng biến môi trường).

1. Bật **Firebase AI Logic** với **Gemini Developer API**.
2. Bật **Authentication → Sign-in method → Anonymous**.
3. Trong **AI Logic → Settings**, bật **authenticated-users mode** khi đã sẵn sàng.
4. Trong **App Check**, đăng ký Web App với **reCAPTCHA Enterprise**.
   - Tạo key loại **Website**, score-based, không bật checkbox challenge.
   - Thêm domain production: `nongtiensonpro.github.io`.
   - Không thêm `localhost` vào key production.
5. Đảm bảo **App Check đang được enforce cho Firebase AI Logic**.
6. Giảm quota **Firebase AI Logic API → Quotas & system limits** cho phù hợp (ví dụ 2–3 request/phút/người dùng).

## 2. Biến môi trường

Sao chép `.env.example` thành `.env.local` (file này đã nằm trong `.gitignore`):

```env
PUBLIC_FIREBASE_APP_CHECK_SITE_KEY=site-key-công-khai-của-bạn
PUBLIC_FIREBASE_AI_MODEL=gemini-3.5-flash-lite
```

- `PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` là **site key công khai**, không phải secret.
- Nếu phát triển local và App Check đang enforce, dùng App Check debug provider:
  - Tạo debug token trong Firebase Console.
  - Đặt `PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN=...` trong `.env.local`.
  - Không đưa debug token lên GitHub hay production.
- Có thể ghi đè cấu hình Firebase public bằng các biến `PUBLIC_FIREBASE_*` khác nếu cần.

## 3. GitHub Actions / GitHub Pages

Trong GitHub repo → **Settings → Secrets and variables → Actions → Variables**, thêm:

- `PUBLIC_FIREBASE_APP_CHECK_SITE_KEY`: site key reCAPTCHA Enterprise.
- `PUBLIC_FIREBASE_AI_MODEL` (tùy chọn): mặc định `gemini-3.5-flash-lite`.

Workflow `.github/workflows/deploy.yml` đã truyền các biến này vào lúc build. Không cần đưa Gemini API Key vào GitHub Secrets.

Ngoài model mặc định, bộ chọn hosted trên giao diện hiện hỗ trợ `gemini-helium`, `gemini-4-hydrogen` và `gemini-3.8-flash`. Đây là các model general-use có structured output và không yêu cầu billing theo tài liệu Firebase AI Logic. Model từ `PUBLIC_FIREBASE_AI_MODEL` vẫn là lựa chọn baseline khi chưa có telemetry; sau đó chế độ **Tự động** xếp hạng theo tỉ lệ thành công và độ trễ trên thiết bị. Không đưa các model Pro yêu cầu Blaze vào danh mục miễn phí.

## 3.1. Replay protection & localhost

- Project đang bật **App Check replay protection** cho Firebase AI Logic, nên code phải khởi tạo AI bằng `useLimitedUseAppCheckTokens: true` để mỗi request lấy một limited-use token mới. Nếu bỏ tùy chọn này, API trả `401 Firebase App Check token is invalid`.
- `PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` là key production, chỉ hợp lệ cho domain đã đăng ký (ví dụ `nongtiensonpro.github.io`). Chạy `npm run dev` trên `localhost`/`127.0.0.1` sẽ bị `appCheck/recaptcha-error` nếu dùng key này.
- Muốn test hosted AI ở local:
  1. Trong `src/services/FirebaseAiService.ts`, debug provider chỉ bật khi `IS_DEV_BUILD` và có `PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN`.
  2. Đặt `PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN=true` trong `.env.local` để SDK in debug token ra console, hoặc dán token debug đã đăng ký.
  3. Vào Firebase Console → App Check → Apps → Web app → Manage debug tokens, thêm debug token đó.
  4. Khởi động lại dev server và tải lại trang. Nếu đổi cấu hình App Check trên Console, nhớ reload page vì Web SDK có thể tạm khóa provider sau lỗi 403/404.

## 4. Hành vi trên giao diện

- Người dùng mở luận giải AI: mặc định dùng **lượt miễn phí**, không cần nhập key.
- Khi App Check lỗi, kiểm tra tab Console: lỗi `appCheck/recaptcha-error` thường do domain chưa được thêm vào reCAPTCHA Enterprise key (nhất là `localhost`), còn `401 Firebase App Check token is invalid` thường do thiếu `useLimitedUseAppCheckTokens: true` khi replay protection đang bật.
- Khi hosted hết quota / bị rate limit / App Check lỗi:
  - Hiển thị thông báo thân thiện.
  - Cho chọn **Dùng API Key của tôi** (BYOK hiện có) hoặc **Để sau** / **Thử lại**.
- Không tự động chuyển đổi qua lại giữa hosted và BYOK.

## 5. Lưu ý bảo mật

- Không đưa Gemini API Key vào `PUBLIC_*`, mã nguồn, GitHub Secrets dùng lúc build frontend, hay `.env` được commit.
- Firebase `apiKey` trong `firebaseConfig` là public project identifier; vẫn nên giới hạn API key đó trong Google Cloud Console cho các API cần thiết.
- Không bao giờ dùng App Check debug provider trong production.
