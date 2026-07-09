import { Toaster as Sonner, type ToasterProps } from "sonner";

function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:border-white/10 group-[.toaster]:bg-slate-950 group-[.toaster]:text-white group-[.toaster]:shadow-2xl",
          description: "group-[.toast]:text-blue-100/65",
          actionButton: "group-[.toast]:bg-cyan-300 group-[.toast]:text-slate-950",
          cancelButton: "group-[.toast]:bg-white/10 group-[.toast]:text-white",
          error:
            "group toast group-[.toaster]:border-red-300/30 group-[.toaster]:bg-red-950 group-[.toaster]:text-red-50",
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
