import React from 'react';

/**
 * Last-resort error catcher, mounted around the whole Inertia app (see
 * `withApp` in app.tsx).
 *
 * Without it, an error thrown while rendering ANY component makes React
 * unmount the entire tree, which looks like a blank white page with no
 * explanation. This shows what actually broke instead, so a blank screen
 * turns into something that can be reported and fixed.
 *
 * It only catches errors thrown while rendering (the cause of blank pages).
 * Errors in event handlers or async code are logged by the browser as usual
 * and do not unmount the page.
 */
type Props = { children?: React.ReactNode };
type State = { error: Error | null; componentStack: string };

export default class AppErrorBoundary extends React.Component<Props, State> {
    state: State = { error: null, componentStack: '' };

    static getDerivedStateFromError(error: Error): Partial<State> {
        return { error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        this.setState({ componentStack: info.componentStack ?? '' });
        // Keep it in the console too, with the page and time, for bug reports.
        console.error('[AppErrorBoundary] render error on', window.location.href, error, info.componentStack);
    }

    private details(): string {
        const { error, componentStack } = this.state;
        return [
            `URL: ${window.location.href}`,
            `Time: ${new Date().toISOString()}`,
            `Browser: ${navigator.userAgent}`,
            '',
            `${error?.name ?? 'Error'}: ${error?.message ?? ''}`,
            '',
            error?.stack ?? '',
            '',
            'Component stack:',
            componentStack.trim(),
        ].join('\n');
    }

    private copy = () => {
        void navigator.clipboard?.writeText(this.details()).catch(() => {});
    };

    render() {
        const { error } = this.state;
        if (!error) return this.props.children;

        // Plain inline styles on purpose: this must still look right when the
        // problem is in the app's own CSS, layouts or components.
        return (
            <div
                role="alert"
                style={{
                    minHeight: '100vh',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '24px',
                    background: '#ffffff',
                    color: '#0A1F1C',
                    fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
                }}
            >
                <div style={{ maxWidth: 720, width: '100%' }}>
                    <h1 style={{ fontSize: 24, fontWeight: 600, margin: 0 }}>This page hit a problem</h1>
                    <p style={{ marginTop: 8, color: 'rgba(10,31,28,0.7)', lineHeight: 1.6 }}>
                        Something went wrong while showing this page. Reloading usually fixes it. If it keeps happening,
                        copy the details below and send them to the developer.
                    </p>

                    <pre
                        style={{
                            marginTop: 16,
                            padding: 14,
                            borderRadius: 10,
                            background: '#f6f6f9',
                            border: '1px solid rgba(10,31,28,0.12)',
                            fontSize: 13,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                        }}
                    >
                        {error.name}: {error.message}
                    </pre>

                    <details style={{ marginTop: 12 }}>
                        <summary style={{ cursor: 'pointer', fontSize: 14, color: '#34325d' }}>Technical details</summary>
                        <pre
                            style={{
                                marginTop: 8,
                                maxHeight: 320,
                                overflow: 'auto',
                                padding: 14,
                                borderRadius: 10,
                                background: '#f6f6f9',
                                border: '1px solid rgba(10,31,28,0.12)',
                                fontSize: 12,
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                            }}
                        >
                            {this.details()}
                        </pre>
                    </details>

                    <div style={{ marginTop: 20, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            style={{ padding: '10px 18px', borderRadius: 8, border: 0, background: '#34325d', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
                        >
                            Reload page
                        </button>
                        <a
                            href="/"
                            style={{ padding: '10px 18px', borderRadius: 8, border: '1px solid rgba(10,31,28,0.2)', color: '#0A1F1C', fontWeight: 600, textDecoration: 'none' }}
                        >
                            Go to homepage
                        </a>
                        <button
                            type="button"
                            onClick={this.copy}
                            style={{ padding: '10px 18px', borderRadius: 8, border: '1px solid rgba(10,31,28,0.2)', background: '#fff', color: '#0A1F1C', fontWeight: 600, cursor: 'pointer' }}
                        >
                            Copy details
                        </button>
                    </div>
                </div>
            </div>
        );
    }
}
