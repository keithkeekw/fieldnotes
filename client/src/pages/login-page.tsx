import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useReducedMotion } from "motion/react";
import { type FormEvent, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { ApiError, api } from "@/lib/api";
import { cn, safeNext } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { FlickeringGrid } from "@/components/ui/flickering-grid";
import { Backlight } from "@/components/ui/backlight";
import { ShineBorder } from "@/components/ui/shine-border";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useDocumentTitle } from "@/components/ui";
import { BlurFade } from "@/components/ui/blur-fade";

export function LoginPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: ["auth"], queryFn: api.status });
  const needsSetup = status.data?.needsSetup ?? false;
  const [username, setUsername] = useState("admin");
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const reduceMotion = useReducedMotion();
  useDocumentTitle(needsSetup ? "Create Workspace" : "Sign In");

  if (status.data?.authenticated) return <Navigate to={next} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      if (needsSetup) await api.setup(username, passphrase);
      else await api.login(username, passphrase);
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Sign-in failed.");
    } finally {
      setPending(false);
    }
  };

  return (
    <BlurFade className="relative flex min-h-svh w-full items-center justify-center overflow-hidden p-6 md:p-10">
      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>
      {reduceMotion ? null : (
        <FlickeringGrid
          className="absolute inset-0 z-0 size-full [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_78%)]"
          squareSize={4}
          gridGap={6}
          color="#71717a"
          maxOpacity={0.22}
          flickerChance={0.12}
          aria-hidden
        />
      )}
      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Backlight blur={20} className="shrink-0">
            <img src="/fieldnotes-icon-v2.svg" alt="" className="size-20" />
          </Backlight>
          <p className="mt-3 text-2xl font-semibold leading-none tracking-tight">FieldNotes</p>
          <p className="mt-2 text-[11px] font-medium tracking-[0.04em] text-muted-foreground">
            Performance &amp; Review Workspace
          </p>
        </div>
        <div className={cn("flex flex-col gap-6")}>
          <div className="relative rounded-lg">
            <Card>
            <CardHeader>
              <CardTitle>{needsSetup ? "Create the Workspace" : "Login to your account"}</CardTitle>
              <CardDescription>
                {needsSetup
                  ? "Set the admin passphrase for this computer."
                  : "Enter your username and passphrase to sign in."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {status.isLoading ? (
                <div className="space-y-4" role="status">
                  <div aria-hidden>
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="mt-2 h-9 w-full rounded-md" />
                  </div>
                  <div aria-hidden>
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="mt-2 h-9 w-full rounded-md" />
                    <Skeleton className="mt-2 h-3 w-52 max-w-full" />
                  </div>
                  <Skeleton className="h-9 w-full rounded-md" aria-hidden />
                  <span className="sr-only">Checking workspace status…</span>
                </div>
              ) : (
                <form onSubmit={submit}>
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="username">Username</FieldLabel>
                      <Input
                        id="username"
                        value={username}
                        autoComplete="username"
                        onChange={(event) => setUsername(event.target.value)}
                        required
                      />
                    </Field>
                    <Field>
                      <div className="flex items-center">
                        <FieldLabel htmlFor="passphrase">Passphrase</FieldLabel>
                        <span className="ml-auto text-xs text-muted-foreground">At least 4 characters</span>
                      </div>
                      <Input
                        id="passphrase"
                        type="password"
                        value={passphrase}
                        autoComplete={needsSetup ? "new-password" : "current-password"}
                        onChange={(event) => setPassphrase(event.target.value)}
                        required
                        minLength={4}
                      />
                      <FieldDescription>At least 4 characters. A PIN is fine.</FieldDescription>
                    </Field>
                    {error ? (
                      <p role="alert" className="text-sm text-destructive">
                        {error}
                      </p>
                    ) : null}
                    <Field>
                      <Button type="submit" className="w-full" disabled={pending}>
                        {pending ? "Working…" : needsSetup ? "Create workspace" : "Login"}
                      </Button>
                    </Field>
                  </FieldGroup>
                </form>
              )}
            </CardContent>
            </Card>
            <ShineBorder
              borderWidth={1.5}
              duration={10}
              shineColor={["#18181b", "#71717a", "#e4e4e7", "#18181b"]}
            />
          </div>
        </div>
      </div>
    </BlurFade>
  );
}
