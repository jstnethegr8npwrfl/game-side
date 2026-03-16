import type { AnimalData, PendingReport } from '../types/animal';
import { pickImageFromUnknown } from '../utils/animalHelpers';

type Props = {
    isOpen: boolean;
    animalStats: AnimalData | null;
    reports: PendingReport[];
    isLoadingReports: boolean;
    activeReportId: string | null;
    onClose: () => void;
    onApproveReport: (report: PendingReport) => void;
};

const pendingCardStyle = {
    background: '#fef3c7',
    border: '1px solid #f59e0b',
    borderRadius: '12px',
    padding: '12px',
    marginBottom: '15px',
    fontSize: '13px',
    color: '#92400e',
    textAlign: 'center' as const,
    lineHeight: 1.5,
};

const actionButtonStyle = {
    borderRadius: '12px', fontWeight: 800, fontSize: '14px',
    padding: '10px 12px', cursor: 'pointer', transition: 'transform 0.15s ease',
    boxShadow: '0 4px 6px rgba(15, 23, 42, 0.15)',
};

function getReportImage(report: PendingReport): string | null {
    const image = pickImageFromUnknown(report);
    return image;
}

export default function ReportsModal({
    isOpen,
    animalStats,
    reports,
    isLoadingReports,
    activeReportId,
    onClose,
    onApproveReport,
}: Props) {
    if (!isOpen || !animalStats) {
        return null;
    }

    return (
        <div
            onClick={onClose}
            style={{
                position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                background: 'rgba(15, 23, 42, 0.35)',
                backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)',
                display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10020,
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: 'linear-gradient(180deg, #ffffff 0%, #f6fbff 100%)',
                    width: '560px', maxHeight: '78vh', borderRadius: '24px', padding: '24px',
                    position: 'relative', border: '3px solid #5b381f',
                    boxShadow: 'inset 0 0 0 2px rgba(253, 237, 199, 0.65), 0 24px 60px rgba(0,0,0,0.18)',
                    color: '#334155', overflow: 'hidden',
                }}
            >
                <button
                    onClick={onClose}
                    style={{
                        position: 'absolute', top: '12px', right: '16px', background: 'none',
                        border: 'none', fontSize: '28px', cursor: 'pointer', color: '#94a3b8',
                    }}
                >
                    ×
                </button>

                <h3 style={{
                    fontFamily: '"Fredoka", sans-serif', marginTop: 0, color: '#1A73E8',
                    fontSize: '1.5rem', textAlign: 'center', fontWeight: 'bold', marginBottom: '4px',
                }}>
                    Daily Reports
                </h3>
                <div style={{ textAlign: 'center', color: '#64748b', marginBottom: '16px', fontSize: '13px' }}>
                    {animalStats.name} ({animalStats.tag})
                </div>

                <div style={{ maxHeight: '60vh', overflowY: 'auto', paddingRight: '4px' }}>
                    {isLoadingReports && <div style={pendingCardStyle}>Loading reports...</div>}
                    {!isLoadingReports && reports.length === 0 && (
                        <div style={pendingCardStyle}>No reports found for this animal yet.</div>
                    )}

                    {!isLoadingReports && reports.map((report) => {
                        const reportImage = getReportImage(report);
                        const isApproved = report.player_confirmed === true;

                        return (
                            <div key={report.id} style={{ ...pendingCardStyle, marginBottom: '10px', textAlign: 'left' as const }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                    <strong>{new Date(Number(report.timestamp) || Date.now()).toLocaleString()}</strong>
                                    <span style={{
                                        borderRadius: '999px', padding: '4px 8px', fontSize: '11px', fontWeight: 800,
                                        background: isApproved ? '#dcfce7' : '#fffbeb',
                                        color: isApproved ? '#14532d' : '#92400e',
                                    }}>
                                        {isApproved ? 'Approved' : 'Pending'}
                                    </span>
                                </div>

                                {reportImage && (
                                    <div style={{
                                        width: '100%',
                                        height: '140px',
                                        marginBottom: '10px',
                                        borderRadius: '10px',
                                        overflow: 'hidden',
                                        border: '1px solid #f59e0b',
                                        background: '#fff7ed',
                                    }}>
                                        <img src={reportImage} alt="Report" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    </div>
                                )}

                                {!reportImage && (
                                    <div style={{
                                        width: '100%',
                                        padding: '8px 10px',
                                        marginBottom: '10px',
                                        borderRadius: '8px',
                                        background: '#fff7ed',
                                        border: '1px dashed #f59e0b',
                                        color: '#9a3412',
                                        fontSize: '12px',
                                        textAlign: 'center',
                                        fontWeight: 700,
                                    }}>
                                        No report photo uploaded
                                    </div>
                                )}

                                <div>Weight: {report.weight ?? '-'} kg</div>
                                <div>Health: {report.health ?? '-'}</div>
                                <div>Feed Used: {report.feed ?? '-'} kg</div>

                                {!isApproved && (
                                    <button
                                        onClick={() => onApproveReport(report)}
                                        style={{
                                            ...actionButtonStyle,
                                            marginTop: '10px',
                                            width: '100%',
                                            background: 'linear-gradient(180deg, #64c484 0%, #349d5b 100%)',
                                            color: '#eefdf2', border: '1px solid #247844',
                                        }}
                                        disabled={activeReportId !== null}
                                    >
                                        {activeReportId === report.id ? 'Approving...' : 'Approve Report'}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
