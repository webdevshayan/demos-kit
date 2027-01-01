import "./globals.css";

export const metadata = {
  title: "Roshni Announcement Board",
  description: "Announcements for Roshni Grammar Elementary School",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
