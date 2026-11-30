<?php

namespace App\Support;

use App\Models\Page;

/**
 * Admin-editable copy for the public auth pages (/login, /register, and the
 * forgot/reset password, verify email, two-factor and confirm password screens).
 *
 * The two pages are Fortify views rather than PageController::show()
 * routes, so they can't rely on a Page row existing: login must keep
 * working even if an admin deletes or unpublishes the row, or the
 * migration/seeder hasn't run yet. So this class holds the default copy
 * (identical to what used to be hardcoded in auth/login.tsx and
 * auth/register.tsx) and layers any active admin-edited sections from
 * the `pages` table on top of it, section by section.
 *
 * The same defaults feed the seeder and the migration, so there is one
 * source of truth for the starting content.
 */
class AuthPageContent
{
    public const PAGES = ['login', 'register'];

    /** The secondary auth screens added after login/register. */
    public const SECONDARY_PAGES = ['forgot-password', 'reset-password', 'verify-email', 'two-factor-challenge', 'confirm-password'];

    /**
     * Page metadata + default sections, in admin display order.
     *
     * @return array<string, array{title:string, template:string, meta_title:string, meta_description:?string, sections: array<string, array{type:string, content:array}>}>
     */
    public static function defaults(): array
    {
        return [
            'login' => [
                'title' => 'Log in',
                'template' => 'auth/login',
                'meta_title' => 'Log in — DASFORMATION',
                'meta_description' => null,
                'sections' => [
                    'brand_panel' => ['type' => 'Brand panel (left side)', 'content' => [
                        'heading' => 'Every filing, one dashboard.',
                        'body' => 'Track your CAC registration, manage compliance documents, and pay filing fees — all in one place, built for Nigerian founders.',
                        'tags' => ['Business Registration', 'Post-Incorporation', 'Compliance'],
                    ]],
                    'header' => ['type' => 'Form heading', 'content' => [
                        'title' => 'Welcome back',
                        'subtitle' => 'Log in to continue your business registration.',
                    ]],
                    'form' => ['type' => 'Form labels', 'content' => [
                        'divider_text' => 'or log in with email',
                        'google_label' => 'Continue with Google',
                        'email_label' => 'Email address',
                        'password_label' => 'Password',
                        'forgot_password_label' => 'Forgot password?',
                        'remember_label' => 'Keep me signed in',
                        'submit_label' => 'Log in',
                        'register_prompt' => 'New to DasFormation?',
                        'register_link_label' => 'Start your registration',
                    ]],
                ],
            ],
            'register' => [
                'title' => 'Register (create account)',
                'template' => 'auth/register',
                'meta_title' => 'Create an account — DASFORMATION',
                'meta_description' => null,
                'sections' => [
                    'brand_panel' => ['type' => 'Brand panel (left side)', 'content' => [
                        'heading' => 'Register your business in days, not weeks.',
                        'steps' => [
                            'Create your account and verify your email.',
                            'Run a free CAC name availability search.',
                            'Submit documents and track your filing status live.',
                        ],
                        'tags' => ['Business Registration', 'Post-Incorporation', 'Compliance'],
                    ]],
                    'header' => ['type' => 'Form heading', 'content' => [
                        'title' => 'Create your account',
                        'subtitle' => 'Start your business registration in minutes.',
                    ]],
                    'form' => ['type' => 'Form labels', 'content' => [
                        'divider_text' => 'or sign up with email',
                        'google_label' => 'Continue with Google',
                        'name_label' => 'Full name',
                        'email_label' => 'Email address',
                        'phone_label' => 'Phone number',
                        'password_label' => 'Password',
                        'password_confirmation_label' => 'Confirm password',
                        'terms_prefix' => 'I agree to the',
                        'terms_link_label' => 'Terms of Service',
                        'terms_joiner' => 'and',
                        'privacy_link_label' => 'Privacy Policy',
                        'submit_label' => 'Create account',
                        'login_prompt' => 'Already have an account?',
                        'login_link_label' => 'Log in',
                    ]],
                ],
            ],

            'forgot-password' => [
                'title' => 'Forgot password',
                'template' => 'auth/forgot-password',
                'meta_title' => 'Forgot password — DASFORMATION',
                'meta_description' => null,
                'sections' => [
                    'header' => ['type' => 'Form heading', 'content' => [
                        'title' => 'Forgot password',
                        'description' => 'Enter your email to receive a password reset link',
                    ]],
                    'form' => ['type' => 'Form labels', 'content' => [
                        'email_label' => 'Email address',
                        'email_placeholder' => 'email@example.com',
                        'submit_label' => 'Email password reset link',
                        'back_prompt' => 'Or, return to',
                        'back_link_label' => 'log in',
                    ]],
                ],
            ],
            'reset-password' => [
                'title' => 'Reset password',
                'template' => 'auth/reset-password',
                'meta_title' => 'Reset password — DASFORMATION',
                'meta_description' => null,
                'sections' => [
                    'header' => ['type' => 'Form heading', 'content' => [
                        'title' => 'Reset password',
                        'description' => 'Please enter your new password below',
                    ]],
                    'form' => ['type' => 'Form labels', 'content' => [
                        'email_label' => 'Email',
                        'password_label' => 'Password',
                        'password_placeholder' => 'Password',
                        'password_confirmation_label' => 'Confirm password',
                        'password_confirmation_placeholder' => 'Confirm password',
                        'submit_label' => 'Reset password',
                    ]],
                ],
            ],
            'verify-email' => [
                'title' => 'Verify email',
                'template' => 'auth/verify-email',
                'meta_title' => 'Email verification — DASFORMATION',
                'meta_description' => null,
                'sections' => [
                    'header' => ['type' => 'Form heading', 'content' => [
                        'title' => 'Check your email',
                        'description' => 'Open the link we sent you to activate your account. This page updates by itself as soon as you do.',
                    ]],
                    'form' => ['type' => 'Form labels', 'content' => [
                        'sent_to_label' => 'We sent a verification link to',
                        'waiting_label' => 'Waiting for you to click the link…',
                        'continue_label' => "I've verified — continue",
                        'not_verified_message' => 'Still not verified — check your inbox, or resend the link below.',
                        'link_sent_message' => 'A new verification link has been sent to your email address.',
                        'resend_label' => 'Resend verification email',
                        'resend_wait_label' => 'Resend available in',
                        'resend_error' => "Couldn't resend the email — please try again in a moment.",
                        'check_error' => "Couldn't check your status — please try again in a moment.",
                        'spam_tip' => "Can't find it? Look in your spam or promotions folder.",
                        'logout_label' => 'Log out',
                    ]],
                ],
            ],
            'two-factor-challenge' => [
                'title' => 'Two-factor authentication',
                'template' => 'auth/two-factor-challenge',
                'meta_title' => 'Two-factor authentication — DASFORMATION',
                'meta_description' => null,
                'sections' => [
                    'code_mode' => ['type' => 'Authentication code screen', 'content' => [
                        'title' => 'Authentication code',
                        'description' => 'Enter the authentication code provided by your authenticator application.',
                        'toggle_label' => 'login using a recovery code',
                    ]],
                    'recovery_mode' => ['type' => 'Recovery code screen', 'content' => [
                        'title' => 'Recovery code',
                        'description' => 'Please confirm access to your account by entering one of your emergency recovery codes.',
                        'placeholder' => 'Enter recovery code',
                        'toggle_label' => 'login using an authentication code',
                    ]],
                    'form' => ['type' => 'Form labels', 'content' => [
                        'submit_label' => 'Continue',
                        'toggle_prompt' => 'or you can',
                    ]],
                ],
            ],
            'confirm-password' => [
                'title' => 'Confirm password',
                'template' => 'auth/confirm-password',
                'meta_title' => 'Confirm password — DASFORMATION',
                'meta_description' => null,
                'sections' => [
                    'header' => ['type' => 'Form heading', 'content' => [
                        'title' => 'Confirm your password',
                        'description' => 'This is a secure area of the application. Please confirm your password before continuing.',
                    ]],
                    'form' => ['type' => 'Form labels', 'content' => [
                        'password_label' => 'Password',
                        'password_placeholder' => 'Password',
                        'submit_label' => 'Confirm password',
                    ]],
                ],
            ],
        ];
    }

    /**
     * Inertia props for one of the two pages: defaults overlaid with the
     * admin-edited sections, plus the page's meta title. Never throws
     * for a missing/unpublished/deleted page — it just serves defaults.
     *
     * @return array{page: array{title:string, meta_description:?string}, sections: array<string, array>}
     */
    public static function props(string $slug): array
    {
        $defaults = static::defaults()[$slug];

        $sections = array_map(fn (array $s) => $s['content'], $defaults['sections']);
        $title = $defaults['meta_title'];
        $description = $defaults['meta_description'];

        $page = Page::where('slug', $slug)->first();

        if ($page) {
            $title = $page->meta_title ?: $title;
            $description = $page->meta_description ?: $description;

            foreach ($page->sectionsForRender() as $key => $content) {
                if (array_key_exists($key, $sections) && is_array($content)) {
                    // Per-field merge so a field an admin blanked out or
                    // never had (e.g. a label added to the defaults after
                    // their row was created) falls back to the default
                    // rather than rendering empty. Lists (tags, steps)
                    // are replaced wholesale, not merged item by item.
                    $sections[$key] = array_merge(
                        $sections[$key],
                        array_filter($content, fn ($v) => $v !== null && $v !== '')
                    );
                }
            }
        }

        return [
            'page' => ['title' => $title, 'meta_description' => $description],
            'sections' => $sections,
        ];
    }

    /**
     * Create any missing Page/section rows from the defaults without
     * touching ones that already exist (so admin edits survive re-runs).
     */
    public static function ensureRows(?array $slugs = null): void
    {
        foreach (static::defaults() as $slug => $def) {
            if ($slugs !== null && ! in_array($slug, $slugs, true)) {
                continue;
            }

            $page = Page::withTrashed()->firstOrCreate(
                ['slug' => $slug],
                [
                    'title' => $def['title'],
                    'template' => $def['template'],
                    'meta_title' => $def['meta_title'],
                    'meta_description' => $def['meta_description'],
                    'is_published' => true,
                ]
            );

            $order = 0;
            foreach ($def['sections'] as $key => $section) {
                $page->sections()->firstOrCreate(
                    ['key' => $key],
                    [
                        'type' => $section['type'],
                        'content' => $section['content'],
                        'sort_order' => $order,
                        'is_active' => true,
                    ]
                );
                $order++;
            }
        }
    }
}
