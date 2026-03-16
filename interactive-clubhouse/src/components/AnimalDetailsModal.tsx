import type { AnimalData, UiMessage } from '../types/animal';

type Props = {
    isOpen: boolean;
    animalStats: AnimalData | null;
    animalImage: string | null;
    isResolvingAnimalImage: boolean;
    uiMessage: UiMessage | null;
    isLoadingReports: boolean;
    hasPendingReport: boolean;
    onClose: () => void;
    onFeed: () => void;
    onOpenReports: () => void;
    isFeedBusy: boolean;
};

const gridItemStyle = {
    background: '#f8fafc', padding: '12px', borderRadius: '12px',
    fontSize: '14px', color: '#334155', border: '1px solid #e2e8f0',
};

const actionButtonStyle = {
    borderRadius: '12px', fontWeight: 800, fontSize: '14px',
    padding: '10px 12px', cursor: 'pointer', transition: 'transform 0.15s ease',
    boxShadow: '0 4px 6px rgba(15, 23, 42, 0.15)',
};

const statusBoxStyle = {
    borderRadius: '10px',
    padding: '10px 12px',
    marginBottom: '12px',
    background: '#e0f2fe',
    border: '1px solid #7dd3fc',
    color: '#0c4a6e',
    fontSize: '13px',
    fontWeight: 700,
    textAlign: 'center' as const,
};

const statusSuccessStyle = {
    background: '#dcfce7',
    border: '1px solid #86efac',
    color: '#14532d',
};

const statusErrorStyle = {
    background: '#fee2e2',
    border: '1px solid #fca5a5',
    color: '#7f1d1d',
};

export default function AnimalDetailsModal({
    isOpen,
    animalStats,
    animalImage,
    isResolvingAnimalImage,
    uiMessage,
    isLoadingReports,
    hasPendingReport,
    onClose,
    onFeed,
    onOpenReports,
    isFeedBusy,
}: Props) {
    if (!isOpen || !animalStats) {
        return null;
    }

    return (
        <div
            onClick={onClose}
            style={{
                position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
                background: 'linear-gradient(180deg, rgba(148, 202, 255, 0.2) 0%, rgba(246, 252, 255, 0.55) 100%)',
                backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
                display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999,
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: 'linear-gradient(180deg, #ffffff 0%, #f6fbff 100%)',
                    width: '430px', borderRadius: '26px', padding: '30px 30px 24px 30px',
                    position: 'relative', border: '3px solid #5b381f',
                    boxShadow: 'inset 0 0 0 2px rgba(253, 237, 199, 0.65), 0 24px 60px rgba(0,0,0,0.18)',
                    color: '#334155',
                }}
            >
                <button
                    onClick={onClose}
                    style={{
                        position: 'absolute', top: '15px', right: '20px', background: 'none',
                        border: 'none', fontSize: '28px', cursor: 'pointer', color: '#94a3b8',
                    }}
                >
                    ×
                </button>

                <h3 style={{
                    fontFamily: '"Fredoka", sans-serif', marginTop: 0, color: '#1A73E8',
                    fontSize: '1.8rem', textAlign: 'center', fontWeight: 'bold', marginBottom: '20px',
                }}>
                    {animalStats.name}
                </h3>

                {animalImage && (
                    <div style={{
                        width: '100%', height: '200px', borderRadius: '16px', overflow: 'hidden',
                        marginBottom: '20px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0',
                    }}>
                        <img src={animalImage} alt={`${animalStats.name} NFT`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                )}

                {!animalImage && isResolvingAnimalImage && (
                    <div style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        marginBottom: '14px',
                        background: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        color: '#1e40af',
                        fontSize: '13px',
                        textAlign: 'center',
                        fontWeight: 700,
                    }}>
                        Loading animal image...
                    </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div style={gridItemStyle}><strong>Species</strong><br />{animalStats.species}</div>
                    <div style={gridItemStyle}><strong>Gender</strong><br />{animalStats.gender}</div>
                    <div style={gridItemStyle}><strong>Health</strong><br />{animalStats.health}</div>
                    <div style={gridItemStyle}><strong>Lineage</strong><br />{animalStats.lineage}</div>
                    <div style={gridItemStyle}><strong>Birth</strong><br />{animalStats.birth}</div>
                    <div style={gridItemStyle}><strong>Weight</strong><br />{animalStats.weight} kg</div>
                </div>

                <div style={{
                    marginTop: '20px', marginBottom: '18px', textAlign: 'center', fontSize: '12px',
                    color: '#64748b', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600,
                }}>
                    Tag ID: {animalStats.tag}
                </div>

                {uiMessage && (
                    <div style={{
                        ...statusBoxStyle,
                        ...(uiMessage.tone === 'success' ? statusSuccessStyle : {}),
                        ...(uiMessage.tone === 'error' ? statusErrorStyle : {}),
                    }}>
                        {uiMessage.text}
                    </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <button
                        onClick={onFeed}
                        style={{
                            ...actionButtonStyle,
                            background: 'linear-gradient(180deg, #f7b24f 0%, #ea8a2f 100%)',
                            color: '#fff8eb', border: '1px solid #be5e16',
                        }}
                        disabled={isFeedBusy}
                    >
                        {isFeedBusy ? 'Feeding...' : 'Feed'}
                    </button>
                    <button
                        onClick={onOpenReports}
                        style={{
                            ...actionButtonStyle,
                            background: 'linear-gradient(180deg, #6eb8ff 0%, #3989ea 100%)',
                            color: '#eef6ff', border: '1px solid #2162b5',
                        }}
                        disabled={isLoadingReports}
                    >
                        {isLoadingReports ? 'Loading...' : hasPendingReport ? 'Reports (Pending)' : 'Reports'}
                    </button>
                </div>
            </div>
        </div>
    );
}
