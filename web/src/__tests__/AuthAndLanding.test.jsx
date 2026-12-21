import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { LandingPage } from '../features/landing/LandingPage';
import {
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '../features/auth/AuthPages';

const mockUseAuth = vi.fn();

vi.mock('../app/providers/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

async function runAxe(container) {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

describe('LandingPage and AuthPages', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: false,
      login: vi.fn(),
      register: vi.fn(),
    });
  });

  it('renders LandingPage with primary workflow links, coverage notice, and zero axe violations', async () => {
    const { container } = render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: /make every digital experience accessible/i })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /get started/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /sign in/i }).length).toBeGreaterThan(0);
    expect(screen.getByText(/automated scans detect/i)).toBeInTheDocument();

    await runAxe(container);
  });

  it('validates login email and password, provides placeholders, and displays backend ApiError cleanly', async () => {
    const user = userEvent.setup();
    const loginMock = vi.fn().mockRejectedValue({
      code: 'INVALID_CREDENTIALS',
      message: 'Incorrect email or password.',
      requestId: 'req-login-1',
    });

    mockUseAuth.mockReturnValue({
      isAuthenticated: false,
      login: loginMock,
    });

    const { container } = render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const emailInput = screen.getByPlaceholderText('name@company.com');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    expect(emailInput).toBeInTheDocument();
    expect(passwordInput).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();

    await user.type(emailInput, 'not-an-email');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();

    await user.clear(emailInput);
    await user.type(emailInput, 'engineer@example.com');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();

    await user.type(passwordInput, 'Kite-Harbor-9241');
    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /show characters/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Incorrect email or password.');
    });
    expect(screen.getByRole('alert')).toHaveTextContent('req-login-1');

    await runAxe(container);
  });

  it('enforces 12-char and common password rules with live green/red feedback on RegisterPage', async () => {
    const user = userEvent.setup();
    const registerMock = vi.fn().mockResolvedValue({});
    mockUseAuth.mockReturnValue({
      isAuthenticated: false,
      register: registerMock,
    });

    const { container } = render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    expect(screen.getByPlaceholderText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('name@company.com')).toBeInTheDocument();
    const passwordInput = screen.getByPlaceholderText('Create a 12+ character passphrase');

    await user.type(screen.getByLabelText(/full name/i), 'Ada Lovelace');
    await user.type(screen.getByLabelText(/email address/i), 'ada@example.com');

    // Too short -> minimum 12 chars rule is red
    await user.type(passwordInput, 'short1');
    const minLenItem = screen.getByText(/minimum 12 characters/i).closest('li');
    expect(minLenItem).toHaveClass('text-red-700');
    expect(passwordInput).toHaveClass('border-red-600');

    await user.click(screen.getByRole('button', { name: /^create account$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 12 characters/i);
    expect(registerMock).not.toHaveBeenCalled();

    // 12+ chars but common password -> common rule turns red while length/letter/digit turn green
    await user.clear(passwordInput);
    await user.type(passwordInput, 'Password1234');
    expect(screen.getByText(/minimum 12 characters/i).closest('li')).toHaveClass(
      'text-emerald-700'
    );
    expect(screen.getByText('Avoid common or predictable passwords').closest('li')).toHaveClass(
      'text-red-700'
    );
    expect(passwordInput).toHaveClass('border-red-600');

    await user.click(screen.getByRole('button', { name: /^create account$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/avoid common or predictable passwords/i);
    expect(registerMock).not.toHaveBeenCalled();

    // Strong passphrase -> all rules and input border turn green
    await user.clear(passwordInput);
    await user.type(passwordInput, 'Kite-Harbor-9241');
    expect(screen.getByText(/strong password — all rules met/i)).toBeInTheDocument();
    expect(screen.getByText(/minimum 12 characters/i).closest('li')).toHaveClass(
      'text-emerald-700'
    );
    expect(screen.getByText('Avoid common or predictable passwords').closest('li')).toHaveClass(
      'text-emerald-700'
    );
    expect(passwordInput).toHaveClass('border-emerald-600');

    await runAxe(container);

    await user.click(screen.getByRole('button', { name: /^create account$/i }));
    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith({
        full_name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'Kite-Harbor-9241',
      });
    });
  });

  it('auto-fills reset and verification tokens from email query links', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/reset-password?token=recovery-token-from-email-123']}>
        <ResetPasswordPage />
      </MemoryRouter>
    );
    expect(screen.getByLabelText(/recovery token/i)).toHaveValue('recovery-token-from-email-123');
    await runAxe(container);

    render(
      <MemoryRouter initialEntries={['/verify-email?token=verify-token-from-email-456']}>
        <VerifyEmailPage />
      </MemoryRouter>
    );
    expect(screen.getByLabelText(/verification token/i)).toHaveValue('verify-token-from-email-456');
  });
});
