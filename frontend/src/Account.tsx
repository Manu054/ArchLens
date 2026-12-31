import { Diagram } from "./Diagram";
import { useEffect, useState } from "react";
import { Brand } from "./Landing";
import { api, go, User } from "./data";
import { Eye, ArrowRight } from "lucide-react";
export function Account({
  page,
  token,
  user,
  save,
  notify,
}: {
  page: string;
  token: string;
  user?: User;
  save: Function;
  notify: Function;
}) {
  const [busy, set] = useState(false),
    [err, error] = useState(""),
    [show, toggle] = useState(false),
    [pass, password] = useState("");
  const settings = page === "settings",
    signup = page === "signup",
    login = page === "login",
    onboard = page === "onboarding";
  const [oauth, enable] = useState(false);
  useEffect(() => {
    if (login || signup)
      api("oauth/config")
        .then((x) => enable(x.enabled))
        .catch(() => enable(false));
    if (token === "denied")
      error("GitHub authorization failed. Check your verified primary email.");
    if (token === "unverified")
      error("Verify your ArchLens email in Settings before linking GitHub.");
  }, []);
  const title = {
    settings: "Account settings",
    signup: "Create your account",
    login: "Welcome back",
    forgot: "Recover your account",
    reset: "Choose a new password",
    verify: "Verify email",
    onboarding: "Make ArchLens yours",
  }[page];
  const field = (
    name: string,
    label: string,
    type = "text",
    required = true,
  ) => (
    <label>
      {label}
      <input
        name={name}
        required={required}
        type={type}
        defaultValue={name === "name" ? user?.name : undefined}
        minLength={type === "password" ? 8 : 1}
        onChange={(e) => name === "password" && password(e.target.value)}
      />
    </label>
  );
  async function send(p, email) {
    const r = await api("mail/" + p, { email });
    notify(
      r.preview
        ? "Development email preview in server console"
        : "Check your email if the account exists.",
    );
  }
  async function submit(e) {
    e.preventDefault();
    error("");
    set(true);
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    try {
      if ("confirm" in data && data.confirm !== data.password)
        throw Error("Passwords do not match");
      if (login || signup) {
        const u = await api(signup ? "register" : "login", {
          name: data.name,
          password: data.password,
          email: data.email,
          remember: data.remember,
        });
        save(u);
        go(u.preferences.role ? "dashboard" : "onboarding");
      } else if (page === "forgot") await send("reset", data.email);
      else if (settings || onboard) {
        const u = await api(
          "me",
          {
            name: data.name,
            password: data.password,
            current: data.current,
            preferences: {
              role: data.role,
              goal: data.goal,
              notifications: data.notifications || "off",
            },
          },
          "PATCH",
        );
        if (data.password) {
          save(null);
          go("login");
        } else {
          save(u);
          notify("Preferences saved");
          if (onboard) go(data.next);
        }
      } else {
        await api("confirm/" + page, { token, password: data.password });
        notify("Updated successfully");
        if (page === "reset") {
          save(null);
          go("login");
        } else ((location.href = "/#dashboard"), location.reload());
      }
    } catch (e) {
      error(String(e));
    } finally {
      set(false);
    }
  }
  const form = (
    <form className="stack account" onSubmit={submit}>
      <h2>{title}</h2>
      {page === "verify" && (
        <p>
          Confirm your email address to finish setting up your ArchLens account.
        </p>
      )}
      {page === "forgot" && (
        <p>Enter your account email to receive a password reset link.</p>
      )}
      {settings && (
        <div>
          {user?.email} ·{" "}
          {user?.verified ? (
            "Verified"
          ) : (
            <button
              type="button"
              onClick={() =>
                send("verify", user?.email).catch((errorFrom) =>
                  error(String(errorFrom)),
                )
              }
            >
              Send verification
            </button>
          )}
        </div>
      )}
      {(settings || signup) && field("name", "Full name")}
      {(signup || login || page === "forgot") &&
        field("email", "Email address", "email")}
      {(onboard || settings) && (
        <>
          <label>
            01 · Your role
            <select name="role" defaultValue={user?.preferences.role}>
              {[
                "Student",
                "Software developer",
                "Software architect",
                "Engineering manager",
                "Other",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            02 · Your goal
            <select name="goal" defaultValue={user?.preferences.goal}>
              {[
                "Understand a codebase",
                "Explore dependencies",
                "Analyze quality",
                "Review changes",
                "Generate documentation",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {onboard && (
            <label>
              03 · First step
              <select name="next">
                <option value="new">Import a repository</option>
                <option value="demo/explorer">Explore CommerceHub</option>
                <option value="dashboard">View dashboard</option>
              </select>
            </label>
          )}
          <label>
            <input
              name="notifications"
              type="checkbox"
              defaultChecked={user?.preferences.notifications !== "off"}
            />{" "}
            Show analysis notifications
          </label>
        </>
      )}
      {settings && (
        <>
          <h3>Change password (optional)</h3>
          {field("current", "Current password", "password", false)}
        </>
      )}
      {(settings || login || signup || page === "reset") && (
        <>
          <div className="password">
            {field(
              "password",
              settings ? "New password" : "Password",
              show ? "text" : "password",
              !settings,
            )}
            <button
              type="button"
              aria-label="Show password"
              className="ghost"
              onClick={() => toggle(!show)}
            >
              <Eye />
            </button>
          </div>
          {!login && (
            <>
              {pass && <meter min="0" max="16" value={pass.length} />}{" "}
              {field(
                "confirm",
                "Confirm password",
                show ? "text" : "password",
                !settings,
              )}
            </>
          )}
        </>
      )}
      {signup && (
        <label>
          <input type="checkbox" required /> I agree to the{" "}
          <a href="#help" target="_blank">
            terms and privacy notice
          </a>
        </label>
      )}
      {login && (
        <div className="row between">
          <label>
            <input type="checkbox" name="remember" /> Remember me
          </label>
          <a href="#forgot">Forgot password?</a>
        </div>
      )}
      {err && <p role="alert">{err}</p>}
      <button disabled={busy} className="primary">
        {busy
          ? "Please wait…"
          : login
            ? "Sign in"
            : signup
              ? "Create account"
              : page === "forgot"
                ? "Send reset link"
                : settings
                  ? "Save changes"
                  : page === "verify"
                    ? "Verify email"
                    : "Continue"}{" "}
        <ArrowRight />
      </button>
      {(signup || login) &&
        (oauth ? (
          <a className="btn" href="/api/oauth/start">
            Continue with GitHub
          </a>
        ) : (
          <button disabled>GitHub sign-in · OAuth unavailable</button>
        ))}
      {!settings && !onboard && (
        <a href={login ? "#signup" : "#login"}>
          {login ? "New here? Create an account" : "Back to sign in"}
        </a>
      )}
      {settings && (
        <button
          type="button"
          className="danger"
          onClick={async () => {
            const current = prompt(
              "Enter your password to permanently delete your account and repositories",
            );
            if (current && confirm("Delete all data?"))
              try {
                await api("me", { current }, "DELETE");
                save(null);
                go("");
              } catch (e) {
                error(String(e));
              }
          }}
        >
          Delete account
        </button>
      )}
    </form>
  );
  return settings ? (
    <div className="card">{form}</div>
  ) : (
    <div className="auth">
      <section>
        <Brand />
        <h2>
          One map.
          <br />
          <b>Your entire codebase.</b>
        </h2>
        <Diagram />
      </section>
      <main>
        <Brand />
        {form}
      </main>
    </div>
  );
}
