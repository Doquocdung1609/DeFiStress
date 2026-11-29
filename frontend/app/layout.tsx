import type { Metadata } from "next";
import "./globals.css";
import "./presentation.css";

export const metadata: Metadata = {
  title: "DeFiStress Lab",
  description: "Phòng mô phỏng rủi ro tài chính phi tập trung",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
