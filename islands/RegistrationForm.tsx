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
    <form method="POST">
      <div style="margin-bottom: 1.25rem;">
        <div style="font-size: 0.72rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.75rem;">
          账号信息
        </div>
        <div class="sams-field">
          <label class="sams-label" for="email">邮箱 *</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            class="sams-input"
            placeholder="用于登录和接收通知"
            defaultValue={values.email}
          />
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem;">
          <div class="sams-field">
            <label class="sams-label" for="password">密码 *</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              class="sams-input"
              placeholder="至少8位"
              value={password}
              onInput={updatePassword}
            />
          </div>
          <div class="sams-field">
            <label class="sams-label" for="passwordConfirm">
              确认密码 *
            </label>
            <input
              id="passwordConfirm"
              name="passwordConfirm"
              type="password"
              required
              class="sams-input"
              placeholder="再次输入"
              value={passwordConfirm}
              onInput={updatePasswordConfirm}
              aria-invalid={hasConfirmation && !passwordsMatch}
              aria-describedby="password-match-message"
            />
          </div>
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
        <div class="sams-field">
          <label class="sams-label" for="displayName">您的姓名 *</label>
          <input
            id="displayName"
            name="displayName"
            required
            class="sams-input"
            placeholder="真实姓名"
            defaultValue={values.displayName}
          />
        </div>
        <div class="sams-field">
          <label class="sams-label" for="companyName">
            所在单位 / 公司 *
          </label>
          <input
            id="companyName"
            name="companyName"
            required
            class="sams-input"
            placeholder="单位或公司全称"
            defaultValue={values.companyName}
          />
        </div>
        <div class="sams-field">
          <label class="sams-label" for="contactPhone">联系电话 *</label>
          <input
            id="contactPhone"
            name="contactPhone"
            type="tel"
            required
            class="sams-input"
            placeholder="请输入联系电话"
            defaultValue={values.contactPhone}
          />
        </div>
      </div>

      <button
        type="submit"
        class="sams-btn sams-btn-primary"
        style="width: 100%; padding: 0.625rem;"
        disabled={hasConfirmation && !passwordsMatch}
      >
        完成注册
      </button>
    </form>
  );
}
