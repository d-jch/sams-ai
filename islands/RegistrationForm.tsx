import type { JSX } from "preact";
import { useState } from "preact/hooks";

export interface RegistrationFormValues {
  email: string;
  displayName: string;
  companyName: string;
  contactPhone: string;
}

interface RegistrationFormProps {
  values: RegistrationFormValues;
}

export default function RegistrationForm(
  { values }: RegistrationFormProps,
) {
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const hasConfirmation = passwordConfirm.length > 0;
  const passwordsMatch = password === passwordConfirm;

  const updatePassword = (event: JSX.TargetedEvent<HTMLInputElement>) => {
    setPassword(event.currentTarget.value);
  };

  const updatePasswordConfirm = (
    event: JSX.TargetedEvent<HTMLInputElement>,
  ) => {
    setPasswordConfirm(event.currentTarget.value);
  };

  return (
    <form method="POST" f-client-nav={false}>
      <div style="margin-bottom: 1.25rem;">
        <div style="font-size: 0.72rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.75rem;">
          账号信息
        </div>
        <fieldset class="fieldset">
          <legend class="fieldset-legend">邮箱 *</legend>
          <input
            id="email"
            name="email"
            type="email"
            required
            class="input w-full"
            placeholder="用于登录和接收通知"
            defaultValue={values.email}
          />
        </fieldset>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem;">
          <fieldset class="fieldset">
            <legend class="fieldset-legend">密码 *</legend>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              class="input w-full"
              placeholder="至少8位"
              value={password}
              onInput={updatePassword}
            />
          </fieldset>
          <fieldset class="fieldset">
            <legend class="fieldset-legend">
              确认密码 *
            </legend>
            <input
              id="passwordConfirm"
              name="passwordConfirm"
              type="password"
              required
              class="input w-full"
              placeholder="再次输入"
              value={passwordConfirm}
              onInput={updatePasswordConfirm}
              aria-invalid={hasConfirmation && !passwordsMatch}
              aria-describedby="password-match-message"
            />
          </fieldset>
        </div>
        {hasConfirmation && (
          <div
            id="password-match-message"
            data-testid="password-match-message"
            aria-live="polite"
            style={`font-size: 0.75rem; margin-top: -0.5rem; color: ${
              passwordsMatch
                ? "var(--success, #22c55e)"
                : "var(--danger, #ef4444)"
            };`}
          >
            {passwordsMatch ? "两次密码一致" : "两次密码不一致"}
          </div>
        )}
      </div>

      <div style="margin-bottom: 1.25rem;">
        <div style="font-size: 0.72rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.75rem;">
          单位信息
        </div>
        <fieldset class="fieldset">
          <legend class="fieldset-legend">您的姓名 *</legend>
          <input
            id="displayName"
            name="displayName"
            required
            class="input w-full"
            placeholder="真实姓名"
            defaultValue={values.displayName}
          />
        </fieldset>
        <fieldset class="fieldset">
          <legend class="fieldset-legend">
            所在单位 / 公司 *
          </legend>
          <input
            id="companyName"
            name="companyName"
            required
            class="input w-full"
            placeholder="单位或公司全称"
            defaultValue={values.companyName}
          />
        </fieldset>
        <fieldset class="fieldset">
          <legend class="fieldset-legend">联系电话 *</legend>
          <input
            id="contactPhone"
            name="contactPhone"
            type="tel"
            required
            class="input w-full"
            placeholder="请输入联系电话"
            defaultValue={values.contactPhone}
          />
        </fieldset>
      </div>

      <button
        type="submit"
        class="btn btn-primary"
        style="width: 100%; padding: 0.625rem;"
        disabled={hasConfirmation && !passwordsMatch}
      >
        完成注册
      </button>
    </form>
  );
}
