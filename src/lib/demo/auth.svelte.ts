/**
 * 演示用身份状态（真实应用中来自登录态 / 会话）。
 * 页头提供访客 / 管理员切换，用于演示“权限不足 → 提权后重试恢复”。
 */
export type Role = 'viewer' | 'admin';

class AuthStore {
  role = $state<Role>('viewer');

  setRole(role: Role): void {
    this.role = role;
  }

  toggle(): void {
    this.role = this.role === 'admin' ? 'viewer' : 'admin';
  }

  get isAdmin(): boolean {
    return this.role === 'admin';
  }
}

export const auth = new AuthStore();
