import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router, routerFuture } from "@/app/router";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";
import "@/styles/globals.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root element missing from index.html");

createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <RouterProvider router={router} future={routerFuture} />
      <Toaster />
    </ThemeProvider>
  </StrictMode>,
);
