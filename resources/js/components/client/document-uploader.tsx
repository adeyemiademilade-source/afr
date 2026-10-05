import { router, useForm } from '@inertiajs/react';
import { route } from "@/lib/route";
import { FormEvent } from 'react';
import { documentTypeLabel } from '@/lib/document-requirements';

// Matches the real Document model's fillable columns.
interface ExistingDocument {
    id: number;
    type: string;
    // Human label from the order's intake schema / the upload's own
    // description; falls back to a label derived from `type`.
    label?: string;
    status: 'pending' | 'approved' | 'rejected';
    rejection_reason?: string | null;
    original_filename?: string | null;
    source: 'client' | 'staff';
}

interface RequiredDocument {
    type: string;
    label: string;
}

interface DocumentUploaderProps {
    engagementId: number;
    requiredDocuments: RequiredDocument[];
    existingDocuments: ExistingDocument[];
}

const STATUS_STYLES: Record<string, string> = {
    pending: 'text-amber-700 bg-amber-50',
    approved: 'text-green-700 bg-green-50',
    rejected: 'text-red-700 bg-red-50',
};

function UploadRow({
    engagementId,
    requirement,
    existing,
}: {
    engagementId: number;
    requirement: RequiredDocument;
    existing?: ExistingDocument;
}) {
    // Client\DocumentController::store() takes a whitelisted
    // documentable_type/documentable_id pair (documents are polymorphic
    // now). This used to post engagement_id, which that endpoint doesn't
    // read, so every upload from the registration page failed validation.
    const { data, setData, post, processing, progress, errors, reset } = useForm<{
        documentable_type: string;
        documentable_id: number;
        type: string;
        file: File | null;
    }>({
        documentable_type: 'engagement',
        documentable_id: engagementId,
        type: requirement.type,
        file: null,
    });

    const canUpload = !existing || existing.status === 'rejected';

    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (!data.file) return;

        post(route('portal.documents.store'), {
            forceFormData: true,
            onSuccess: () => reset('file'),
        });
    };

    const removeDoc = () => {
        if (!existing) return;
        router.delete(route('portal.documents.destroy', existing.id));
    };

    return (
        <div className="flex items-center justify-between gap-4 border-b py-3 last:border-b-0">
            <div className="flex-1">
                <p className="text-sm font-medium text-gray-900">{requirement.label}</p>
                {existing && (
                    <div className="mt-1 flex items-center gap-2">
                        <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                STATUS_STYLES[existing.status] ?? 'bg-gray-100 text-gray-700'
                            }`}
                        >
                            {existing.status}
                        </span>
                        {existing.original_filename && (
                            <a
                                href={route('portal.documents.preview', existing.id)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-blue-600 hover:underline"
                            >
                                {existing.original_filename}
                            </a>
                        )}
                        {existing.status === 'rejected' && existing.rejection_reason && (
                            <span className="text-xs text-red-600">{existing.rejection_reason}</span>
                        )}
                    </div>
                )}
                {errors.file && <p className="mt-1 text-xs text-red-600">{errors.file}</p>}
            </div>

            {canUpload ? (
                <form onSubmit={submit} className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-2">
                        <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={(e) => setData('file', e.target.files?.[0] ?? null)}
                            disabled={processing}
                            className="text-sm"
                        />
                        <button
                            type="submit"
                            disabled={processing || !data.file}
                            className="rounded bg-gray-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                        >
                            {processing ? `Uploading… ${progress?.percentage ?? 0}%` : 'Upload'}
                        </button>
                    </div>
                    {processing && (
                        <div className="h-1.5 w-40 overflow-hidden rounded-full bg-gray-200">
                            <div
                                className="h-full rounded-full bg-gray-900 transition-all"
                                style={{ width: `${progress?.percentage ?? 0}%` }}
                            />
                        </div>
                    )}
                </form>
            ) : existing?.status === 'pending' ? (
                <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">Awaiting review</span>
                    {existing.source === 'client' && (
                        <button
                            type="button"
                            onClick={removeDoc}
                            className="text-xs text-gray-400 underline hover:text-red-600"
                        >
                            Remove
                        </button>
                    )}
                </div>
            ) : (
                <span className="text-xs text-gray-500">Approved</span>
            )}
        </div>
    );
}

function ExtraDocumentRow({ document }: { document: ExistingDocument }) {
    const removeDoc = () => {
        router.delete(route('portal.documents.destroy', document.id));
    };

    return (
        <div className="flex items-center justify-between gap-4 border-b py-3 last:border-b-0">
            <div className="flex-1">
                <p className="text-sm font-medium text-gray-900">{document.label ?? documentTypeLabel(document.type)}</p>
                <div className="mt-1 flex items-center gap-2">
                    <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            STATUS_STYLES[document.status] ?? 'bg-gray-100 text-gray-700'
                        }`}
                    >
                        {document.status}
                    </span>
                    {document.original_filename && (
                        <a
                            href={route('portal.documents.preview', document.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:underline"
                        >
                            {document.original_filename}
                        </a>
                    )}
                    {document.status === 'rejected' && document.rejection_reason && (
                        <span className="text-xs text-red-600">{document.rejection_reason}</span>
                    )}
                </div>
            </div>

            {document.source === 'staff' ? (
                // Staff uploaded this one — read-only, no delete. A
                // client shouldn't be able to remove something staff
                // put on file, even while it's still pending.
                <span className="text-xs text-gray-400">Provided by DASFORMATION</span>
            ) : document.status === 'pending' ? (
                <button
                    type="button"
                    onClick={removeDoc}
                    className="text-xs text-gray-400 underline hover:text-red-600"
                >
                    Remove
                </button>
            ) : (
                <span className="text-xs text-gray-500">{document.status === 'approved' ? 'Approved' : ''}</span>
            )}
        </div>
    );
}

export default function DocumentUploader({ engagementId, requiredDocuments, existingDocuments }: DocumentUploaderProps) {
    const requiredTypes = new Set(requiredDocuments.map((r) => r.type));
    const byType = new Map(existingDocuments.map((d) => [d.type, d]));
    const extraDocuments = existingDocuments.filter((d) => !requiredTypes.has(d.type));

    return (
        <div className="divide-y">
            {requiredDocuments.map((req) => (
                <UploadRow
                    key={req.type}
                    engagementId={engagementId}
                    requirement={req}
                    existing={byType.get(req.type)}
                />
            ))}
            {extraDocuments.map((doc) => (
                <ExtraDocumentRow key={doc.id} document={doc} />
            ))}
        </div>
    );
}