import NavBar from "@/components/NavBar";
import FooterPage from "@/components/Footer";
import SocialMedia from "@/components/SocialMedia";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <NavBar />

      <main className="flex-grow">
        {children}
      </main>

      <SocialMedia />

      <FooterPage />
    </>
  );
}