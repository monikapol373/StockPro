import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthShell from "../components/AuthShell";

const API = import.meta.env.VITE_API_URL;

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState("loading"); // loading | success | error
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Invalid verification link.");
      return;
    }

    const verify = async () => {
      try {
        const res = await fetch(`${API}/auth/verify/${token}`);
        const data = await res.json();
        if (res.ok) {
          setStatus("success");
          setMessage(data.message || "Email verified successfully!");
        } else {
          setStatus("error");
          setMessage(data.error || "Verification failed.");
        }
      } catch {
        setStatus("error");
        setMessage("Something went wrong. Please try again.");
      }
    };

    verify();
  }, [token]);

  return (
    <AuthShell>
      <div className="au-verify-box">
        {status === "loading" && (
          <>
            <div className="au-verify-icon">⏳</div>
            <h2>Verifying your email...</h2>
            <p className="au-sub">Please wait a moment.</p>
          </>
        )}

        {status === "success" && (
          <>
            <div className="au-verify-icon">✅</div>
            <h2>Email Verified!</h2>
            <p className="au-sub">{message}</p>
            <Link
              to="/login"
              className="au-btn"
              style={{ display: "block", textAlign: "center", marginTop: "1.5rem" }}
            >
              Login to your account
            </Link>
          </>
        )}

        {status === "error" && (
          <>
            <div className="au-verify-icon">❌</div>
            <h2>Verification Failed</h2>
            <p className="au-sub">{message}</p>
            <Link
              to="/register"
              className="au-btn"
              style={{ display: "block", textAlign: "center", marginTop: "1.5rem" }}
            >
              Register again
            </Link>
          </>
        )}
      </div>
    </AuthShell>
  );
};

export default VerifyEmail;