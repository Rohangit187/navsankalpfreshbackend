"use client";
import { useRouter, useSearchParams } from "next/navigation";
import AuthForm from "@/components/auth/AuthForm";
import styles from "./page.module.css";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const redirect = params.get("redirect") || "/";

  // AuthForm already shows a success toast — just redirect here
  const handleSuccess = () => {
    router.push(redirect);
  };

  return (
    <div className={styles.page}>
      <AuthForm onSuccess={handleSuccess} />
    </div>
  );
}
