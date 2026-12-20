import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "@/App";
import { ApiError } from "@/lib/api";
import "./index.css";
import "streamdown/styles.css";

try {
  const savedTheme = window.localStorage.getItem("theme");
  document.documentElement.classList.toggle("dark", savedTheme === "dark");
} catch {
  document.documentElement.classList.remove("dark");
}

window.addEventListener("storage", (event) => {
  if (event.key !== "theme") return;
  document.documentElement.classList.toggle("dark", event.newValue === "dark");
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, error) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 404)) return false;
        return count < 1;
      },
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
