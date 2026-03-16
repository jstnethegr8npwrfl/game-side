import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { KapogianNft, RemintAnimalOption, RemintRequest } from '../types/animal';

type Props = {
    isOpen: boolean;
    inventory: KapogianNft[];
    animalOptions: RemintAnimalOption[];
    isLoadingInventory: boolean;
    maxAnimalsPerKapogian: number;
    isSubmitting: boolean;
    statusMessage: string | null;
    txDigest: string | null;
    debugLines: string[];
    onClose: () => void;
    onSubmit: (request: RemintRequest) => void;
};

const panelStyle: CSSProperties = {
    width: 'min(860px, 92vw)',
    maxHeight: '86vh',
    background: 'linear-gradient(180deg, #fffef6 0%, #fff9eb 100%)',
    border: '3px solid #5b381f',
    borderRadius: '24px',
    boxShadow: '0 25px 60px rgba(15, 23, 42, 0.28)',
    overflow: 'hidden',
};

export default function RemintingStationModal({
    isOpen,
    inventory,
    animalOptions,
    isLoadingInventory,
    maxAnimalsPerKapogian,
    isSubmitting,
    statusMessage,
    txDigest,
    debugLines,
    onClose,
    onSubmit,
}: Props) {
    const [selectedKapogianId, setSelectedKapogianId] = useState<string>('');
    const [selectedAnimalId, setSelectedAnimalId] = useState<string>('');

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        setSelectedKapogianId((current) => {
            if (current && inventory.some((item) => item.id === current)) {
                return current;
            }
            return inventory[0]?.id ?? '';
        });

        setSelectedAnimalId((current) => {
            if (current && animalOptions.some((item) => item.id === current)) {
                return current;
            }
            return animalOptions[0]?.id ?? '';
        });
    }, [animalOptions, inventory, isOpen]);

    const selectedAnimal = useMemo(
        () => animalOptions.find((item) => item.id === selectedAnimalId) ?? null,
        [animalOptions, selectedAnimalId],
    );

    const selectedKapogian = useMemo(
        () => inventory.find((item) => item.id === selectedKapogianId) ?? null,
        [inventory, selectedKapogianId],
    );

    if (!isOpen) {
        return null;
    }

    const selectedAnimalCount = selectedKapogian?.animalCount ?? 0;
    const selectedMax = selectedKapogian?.maxAnimals ?? maxAnimalsPerKapogian;
    const isSelectedKapogianFull = Boolean(selectedKapogian) && selectedAnimalCount >= selectedMax;
    const canSubmit = Boolean(selectedAnimal && selectedKapogian) && !isSubmitting && !isSelectedKapogianFull;

    return (
        <div
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 10030,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                background: 'rgba(15, 23, 42, 0.55)',
                backdropFilter: 'blur(6px)',
                WebkitBackdropFilter: 'blur(6px)',
                padding: '20px',
            }}
        >
            <div onClick={(event) => event.stopPropagation()} style={panelStyle}>
                <div
                    style={{
                        background: 'linear-gradient(90deg, #7c4a20 0%, #925d2d 45%, #b0773f 100%)',
                        color: '#fff7ed',
                        padding: '14px 18px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 900, letterSpacing: '0.4px' }}>Reminting Station</div>
                        <div style={{ fontSize: '0.85rem', opacity: 0.9 }}>Select Kapogian, choose animal, pay 100 USDC</div>
                    </div>
                    <button
                        onClick={onClose}
                        disabled={isSubmitting}
                        style={{
                            border: '1px solid rgba(255,255,255,0.35)',
                            borderRadius: '12px',
                            background: 'rgba(255,255,255,0.16)',
                            color: '#fff7ed',
                            padding: '6px 10px',
                            fontWeight: 700,
                        }}
                    >
                        Close
                    </button>
                </div>

                <div style={{ padding: '18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                    <div style={{ border: '1px solid #e4d9c3', borderRadius: '16px', padding: '14px', background: '#fffdf8' }}>
                        <div style={{ fontWeight: 800, color: '#7c4a20', marginBottom: '10px' }}>1. Select Kapogian NFT</div>
                        <div style={{ display: 'grid', gap: '10px', maxHeight: '240px', overflowY: 'auto' }}>
                            {isLoadingInventory && (
                                <div style={{ border: '1px dashed #d6c8ac', borderRadius: '12px', padding: '10px', color: '#7b6245' }}>
                                    Loading Kapogian inventory from wallet and kiosks...
                                </div>
                            )}
                            {!isLoadingInventory && inventory.length === 0 && (
                                <div style={{ border: '1px dashed #d6c8ac', borderRadius: '12px', padding: '10px', color: '#7b6245' }}>
                                    No Kapogian NFT found.
                                </div>
                            )}
                            {inventory.map((item) => {
                                const active = item.id === selectedKapogianId;
                                const count = item.animalCount ?? 0;
                                const maxAnimals = item.maxAnimals ?? maxAnimalsPerKapogian;
                                const isFull = count >= maxAnimals;
                                return (
                                    <button
                                        key={item.id}
                                        onClick={() => setSelectedKapogianId(item.id)}
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: '58px 1fr',
                                            gap: '10px',
                                            textAlign: 'left',
                                            borderRadius: '12px',
                                            border: active ? '2px solid #2563eb' : '1px solid #d6c8ac',
                                            background: active ? '#eff6ff' : '#fff',
                                            padding: '8px',
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: '58px',
                                                height: '58px',
                                                borderRadius: '10px',
                                                overflow: 'hidden',
                                                border: '1px solid #e6d7bd',
                                                background: '#f8f3e8',
                                            }}
                                        >
                                            {item.imageUrl ? (
                                                <img src={item.imageUrl} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            ) : (
                                                <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#8b6a46', fontWeight: 800 }}>NFT</div>
                                            )}
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 800, color: '#1e293b' }}>{item.name}</div>
                                            <div style={{ color: '#64748b', fontSize: '0.8rem' }}>{item.id.slice(0, 10)}...</div>
                                            <div style={{ color: isFull ? '#b91c1c' : '#64748b', fontSize: '0.78rem', fontWeight: 700 }}>
                                                Animals: {count}/{maxAnimals} {isFull ? '(Full)' : ''}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div style={{ border: '1px solid #e4d9c3', borderRadius: '16px', padding: '14px', background: '#fffdf8' }}>
                        <div style={{ fontWeight: 800, color: '#7c4a20', marginBottom: '10px' }}>2. Select Animal</div>
                        <div style={{ display: 'grid', gap: '8px' }}>
                            {animalOptions.map((animal) => {
                                const active = animal.id === selectedAnimalId;
                                return (
                                    <button
                                        key={animal.id}
                                        onClick={() => setSelectedAnimalId(animal.id)}
                                        style={{
                                            borderRadius: '12px',
                                            border: active ? '2px solid #2563eb' : '1px solid #d6c8ac',
                                            background: active ? '#eff6ff' : '#fff',
                                            padding: '10px',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                        }}
                                    >
                                        <span style={{ fontWeight: 800, color: '#1e293b' }}>{animal.label}</span>
                                        <span style={{ fontSize: '1.2rem' }}>{animal.emoji}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div style={{ marginTop: '14px', borderRadius: '12px', background: '#f6efe1', border: '1px solid #dfd0b1', padding: '10px' }}>
                            <div style={{ fontWeight: 800, color: '#6b4e2f', marginBottom: '4px' }}>3. Payment</div>
                            <div style={{ color: '#7b6245', fontSize: '0.92rem' }}>
                                Remint fee: <strong>100 USDC</strong>
                            </div>
                        </div>

                        <button
                            onClick={() => {
                                if (!selectedKapogian || !selectedAnimal) {
                                    return;
                                }

                                onSubmit({
                                    kapogianId: selectedKapogian.id,
                                    animalType: selectedAnimal.animalType,
                                    paymentAmountUsdc: 100,
                                });
                            }}
                            disabled={!canSubmit}
                            style={{
                                width: '100%',
                                marginTop: '14px',
                                borderRadius: '14px',
                                border: '1px solid #1956bd',
                                background: canSubmit
                                    ? 'linear-gradient(180deg, #5aa0ff 0%, #2f6ee5 100%)'
                                    : 'linear-gradient(180deg, #9db6e6 0%, #7f99ca 100%)',
                                color: '#eff6ff',
                                fontWeight: 900,
                                padding: '11px 12px',
                            }}
                        >
                            {isSubmitting ? 'Processing...' : 'Remint Now'}
                        </button>
                        {isSelectedKapogianFull && (
                            <div style={{ marginTop: '8px', color: '#b91c1c', fontSize: '0.82rem', fontWeight: 700 }}>
                                This Kapogian already has {selectedAnimalCount} animals. Maximum is {selectedMax}.
                            </div>
                        )}
                    </div>
                </div>

                <div
                    style={{
                        borderTop: '1px solid #eadfc9',
                        padding: '14px 18px 18px 18px',
                        background: '#fffaf1',
                    }}
                >
                    {statusMessage && <div style={{ color: '#64748b', fontSize: '0.92rem', fontWeight: 700 }}>{statusMessage}</div>}
                    {txDigest && (
                        <div style={{ marginTop: '4px', color: '#0f766e', fontSize: '0.86rem' }}>
                            Tx Digest: {txDigest}
                        </div>
                    )}
                    {debugLines.length > 0 && (
                        <div
                            style={{
                                marginTop: '12px',
                                border: '1px dashed #d6c8ac',
                                borderRadius: '12px',
                                padding: '10px',
                                background: '#fffdf8',
                            }}
                        >
                            <div style={{ color: '#7c4a20', fontSize: '0.82rem', fontWeight: 800, marginBottom: '6px' }}>
                                Inventory Debug
                            </div>
                            <div style={{ display: 'grid', gap: '4px' }}>
                                {debugLines.map((line, index) => (
                                    <div key={`${line}-${index}`} style={{ color: '#64748b', fontSize: '0.78rem', wordBreak: 'break-word' }}>
                                        {line}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
