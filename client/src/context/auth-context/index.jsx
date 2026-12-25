import { Skeleton } from "@/components/ui/skeleton";
import { initialSignInFormData, initialSignUpFormData } from "@/config";
import { checkAuthService, loginService, registerService } from "@/services";
import { createContext, useEffect, useState } from "react";

export const AuthContext = createContext(null);

export default function AuthProvider({ children }) {
  const [signInFormData, setSignInFormData] = useState(initialSignInFormData);
  const [signUpFormData, setSignUpFormData] = useState(initialSignUpFormData);
  const [auth, setAuth] = useState({
    authenticate: false,
    user: null,
  });
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");

  async function handleRegisterUser(event) {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    setAuthMessage("");
    try {
      const data = await registerService(signUpFormData);
      if (!data?.success) {
        setAuthError(data?.message || "Unable to create account.");
        return false;
      }
      setSignInFormData({ ...initialSignInFormData, userEmail: signUpFormData.userEmail.trim() });
      setSignUpFormData(initialSignUpFormData);
      setAuthMessage("Account created. Enter your password to sign in.");
      return true;
    } catch (error) {
      setAuthError(error?.response?.data?.message || "Unable to create account.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLoginUser(event) {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    setAuthMessage("");
    try {
      const data = await loginService(signInFormData);
      if (data.success) {
        sessionStorage.setItem("accessToken", JSON.stringify(data.data.accessToken));
        setSignInFormData(initialSignInFormData);
        setSignUpFormData(initialSignUpFormData);
        setAuth({ authenticate: true, user: data.data.user });
      } else {
        setAuth({ authenticate: false, user: null });
        setAuthError(data?.message || "Unable to sign in.");
      }
    } catch (error) {
      setAuth({
        authenticate: false,
        user: null,
      });
      setAuthError(error?.response?.data?.message || "Unable to sign in.");
    } finally {
      setAuthLoading(false);
    }
  }

  //check auth user

  async function checkAuthUser() {
    try {
      const data = await checkAuthService();
      if (data.success) {
        setAuth({
          authenticate: true,
          user: data.data.user,
        });
        setLoading(false);
      } else {
        setAuth({
          authenticate: false,
          user: null,
        });
        setLoading(false);
      }
    } catch (error) {
      if (!error?.response?.data?.success) {
        setAuth({
          authenticate: false,
          user: null,
        });
        setLoading(false);
      }
    }
  }

  function resetCredentials() {
    sessionStorage.removeItem("accessToken");
    setAuth({
      authenticate: false,
      user: null,
    });
  }

  function clearAuthFeedback() {
    setAuthError("");
    setAuthMessage("");
  }

  useEffect(() => {
    checkAuthUser();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        signInFormData,
        setSignInFormData,
        signUpFormData,
        setSignUpFormData,
        handleRegisterUser,
        handleLoginUser,
        auth,
        updateName: (userName) => setAuth(current => current.user ? { ...current, user: { ...current.user, userName } } : current),
        resetCredentials,
        authLoading,
        authError,
        authMessage,
        clearAuthFeedback,
      }}
    >
      {loading ? <Skeleton /> : children}
    </AuthContext.Provider>
  );
}
