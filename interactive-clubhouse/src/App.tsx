import { useEffect, useState, useRef, useCallback } from 'react';
import { ConnectButton, useCurrentAccount, useSignAndExecuteTransaction, useSuiClient } from '@mysten/dapp-kit';
import Swal from 'sweetalert2';
import { collection, addDoc, getDocs, query, where, updateDoc, doc } from 'firebase/firestore';
import AnimalDetailsModal from './components/AnimalDetailsModal';
import ReportsModal from './components/ReportsModal';
import RemintingStationModal from './components/RemintingStationModal';
import { db } from './services/firebase';
import { buildRemintTransaction, REMINT_MAX_ANIMALS_PER_KAPOGIAN, REMINT_PRICE_USDC_RAW } from './services/reminting';
import type {
    AnimalData,
    PendingReport,
    ActionKind,
    UiMessage,
    KapogianNft,
    RemintAnimalOption,
    RemintRequest,
    RemintStage,
} from './types/animal';
import {
    getErrorMessage,
    asNonEmptyString,
    isMeaningfulLookupValue,
    pickNftImageFromUnknown,
    normalizeAnimalPayload,
    normalizeKapogianCollection,
} from './utils/animalHelpers';

const modalAlert = Swal.mixin({
    didOpen: () => {
        const container = Swal.getContainer();
        if (container) {
            container.style.zIndex = '20000';
        }
    },
});

const FEED_FEE_SUI = 0;
const FARM_PACKAGE_ID = (
    import.meta.env.VITE_FARM_PACKAGE_ID ??
    import.meta.env.VITE_PACKAGE_ID ??
    import.meta.env.VITE_MOVE_PACKAGE_ID ??
    ''
).trim();

const KAPOGIAN_PACKAGE_ID = (
    import.meta.env.VITE_KAPOGIAN_PACKAGE_ID ??
    '0xe0a43f386a16dbcf05feef1ed2b2b5bcbb73013e63efd25c996618baf0ed9c62'
).trim();

const KAPOGIAN_STRUCT_TYPE = (
    import.meta.env.VITE_KAPOGIAN_STRUCT_TYPE ??
    (KAPOGIAN_PACKAGE_ID ? `${KAPOGIAN_PACKAGE_ID}::character_nft::Character` : '')
).trim();

const KIOSK_OWNER_CAP_TYPE = '0x2::kiosk::KioskOwnerCap';

export default function App() {
    console.log('ENV CHECK:', { KAPOGIAN_STRUCT_TYPE, KAPOGIAN_PACKAGE_ID });

    const account = useCurrentAccount();
    const suiClient = useSuiClient();
    const { mutateAsync: signAndExecuteTransaction } = useSignAndExecuteTransaction();
    const isWalletConnected = Boolean(account?.address);
    const gameUrl = 'https://preview.construct.net/#r9srhxxn';

    const theme = {
        primaryBlue: '#1A73E8',
        textMain: '#334155',
        titleFont: '"Fredoka", sans-serif',
        bodyFont: '"Nunito", sans-serif',
    };

    const remintAnimalOptions: RemintAnimalOption[] = [
        { id: 'cow', label: 'Cow', animalType: 0, emoji: '🐄', color: '#fbbf24' },
        { id: 'goat', label: 'Goat', animalType: 1, emoji: '🐐', color: '#f59e0b' },
        { id: 'chicken', label: 'Chicken', animalType: 2, emoji: '🐔', color: '#fb7185' },
        { id: 'duck', label: 'Duck', animalType: 3, emoji: '🦆', color: '#38bdf8' },
    ];

    const [animalStats, setAnimalStats] = useState<AnimalData | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [pendingReport, setPendingReport] = useState<PendingReport | null>(null);
    const [animalReports, setAnimalReports] = useState<PendingReport[]>([]);
    const [isReportModalOpen, setIsReportModalOpen] = useState(false);
    const [isLoadingReports, setIsLoadingReports] = useState(false);
    const [activeReportId, setActiveReportId] = useState<string | null>(null);
    const [activeAction, setActiveAction] = useState<ActionKind | null>(null);
    const [uiMessage, setUiMessage] = useState<UiMessage | null>(null);
    const [resolvedAnimalImage, setResolvedAnimalImage] = useState<string | null>(null);
    const [isResolvingAnimalImage, setIsResolvingAnimalImage] = useState(false);
    const imageByTagCacheRef = useRef<Map<string, string>>(new Map());

    const [isRemintModalOpen, setIsRemintModalOpen] = useState(false);
    const [kapogianInventory, setKapogianInventory] = useState<KapogianNft[]>([]);
    const [isLoadingRemintInventory, setIsLoadingRemintInventory] = useState(false);
    const [remintDebugLines, setRemintDebugLines] = useState<string[]>([]);
    const [usdcCoinObjectId, setUsdcCoinObjectId] = useState<string>((import.meta.env.VITE_USDC_COIN_OBJECT_ID ?? '').trim());
    const [, setRemintStage] = useState<RemintStage>('idle');
    const [remintStatusMessage, setRemintStatusMessage] = useState<string | null>(null);
    const [remintTxDigest, setRemintTxDigest] = useState<string | null>(null);
    const [isSubmittingRemint, setIsSubmittingRemint] = useState(false);

    const iframeRef = useRef<HTMLIFrameElement>(null);

    const scaleFactor = 0.8;
    const frameThickness = 18;
    const gameOuterWidth = 1280 * scaleFactor + frameThickness * 2 + 28;

    const injectWalletAddress = useCallback(() => {
        const address = account?.address || '';
        if (!address) return;
        try {
            if (iframeRef.current && iframeRef.current.contentWindow) {
                iframeRef.current.contentWindow.postMessage(
                    { type: 'WALLET_UPDATE', address }, '*'
                );
            }
        } catch (error) {
            console.error('Failed to send wallet data:', error);
        }
    }, [account?.address]);

    const getAnimalLookupCandidates = useCallback((animal: AnimalData | null): string[] => {
        if (!animal) return [];
        const candidates = [animal.id, animal.objectId, animal.objectID, animal.ObjectID, animal.tag];
        const unique = new Set<string>();
        for (const candidate of candidates) {
            if (typeof candidate !== 'string') continue;
            const trimmed = candidate.trim();
            if (!isMeaningfulLookupValue(trimmed)) continue;
            unique.add(trimmed);
        }
        return Array.from(unique);
    }, []);

    const getAnimalLookupKey = useCallback((animal: AnimalData | null): string | null => {
        const candidates = getAnimalLookupCandidates(animal);
        return candidates.length > 0 ? candidates[0] : null;
    }, [getAnimalLookupCandidates]);

    const extractCountFromFields = useCallback((source: unknown): number | undefined => {
        if (!source || typeof source !== 'object') return undefined;
        const record = source as Record<string, unknown>;
        const directKeys = [
            'animalCount', 'animal_count', 'animals_count',
            'offspringCount', 'offspring_count',
            'farmAnimalCount', 'farm_animal_count', 'count',
        ];
        for (const key of directKeys) {
            const value = record[key];
            if (typeof value === 'number' && Number.isFinite(value)) return value;
            if (typeof value === 'string') {
                const parsed = Number(value);
                if (Number.isFinite(parsed)) return parsed;
            }
        }
        const collectionKeys = ['animals', 'offspring', 'farmAnimals', 'farm_animals'];
        for (const key of collectionKeys) {
            const value = record[key];
            if (Array.isArray(value)) return value.length;
        }
        const nestedKeys = ['fields', 'value', 'metadata', 'payload', 'details'];
        for (const key of nestedKeys) {
            const resolved = extractCountFromFields(record[key]);
            if (resolved !== undefined) return resolved;
        }
        return undefined;
    }, []);

    const isKapogianTypeMatch = useCallback((objectType: string | null | undefined): boolean => {
        if (!objectType || !KAPOGIAN_STRUCT_TYPE) return false;
        return objectType.toLowerCase().startsWith(KAPOGIAN_STRUCT_TYPE.toLowerCase());
    }, []);

    const fetchKapogianInventoryFromChain = useCallback(async (): Promise<KapogianNft[]> => {
        console.log('FETCH CALLED, account:', account?.address);

        if (!account?.address) {
            setRemintDebugLines(['No wallet connected.']);
            return [];
        }

        const debugLines: string[] = [
            `Wallet: ${account.address}`,
            `Kapogian type filter: ${KAPOGIAN_STRUCT_TYPE || 'not set'}`,
        ];

        try {
            // Step 1: Find all KioskOwnerCaps in the wallet
            let cursor: string | null | undefined = null;
            let hasNextPage = true;
            const allCaps: any[] = [];

            while (hasNextPage) {
                const capsResponse = await suiClient.getOwnedObjects({
                    owner: account.address,
                    filter: { StructType: KIOSK_OWNER_CAP_TYPE },
                    options: { showContent: true, showType: true },
                    cursor,
                    limit: 50,
                });
                allCaps.push(...capsResponse.data);
                cursor = capsResponse.nextCursor;
                hasNextPage = capsResponse.hasNextPage;
            }

            console.log('KioskOwnerCaps found:', allCaps.length);
            console.log('First cap data:', JSON.stringify(allCaps[0]?.data, null, 2));
            debugLines.push(`KioskOwnerCaps found: ${allCaps.length}`);

            // Step 2: Extract kiosk IDs from the `for` field of each cap
            const kioskIds = allCaps
                .map((entry) => {
                    const fields = (entry.data?.content as { fields?: Record<string, unknown> } | null)?.fields;
                    const kioskId = fields?.['for'];
                    return typeof kioskId === 'string' ? kioskId : null;
                })
                .filter((id): id is string => Boolean(id));

            debugLines.push(`Kiosk IDs extracted: ${kioskIds.length > 0 ? kioskIds.join(', ') : 'none'}`);

            const allKapogians: KapogianNft[] = [];

            if (kioskIds.length > 0) {
                for (const kioskId of kioskIds) {
                    debugLines.push(`Scanning kiosk: ${kioskId.slice(0, 10)}...`);

                    let fieldCursor: string | null | undefined = null;
                    let fieldHasNextPage = true;
                    const itemIds: string[] = [];

                    while (fieldHasNextPage) {
                        const fieldsResponse = await suiClient.getDynamicFields({
                            parentId: kioskId,
                            cursor: fieldCursor,
                            limit: 50,
                        });

                        console.log(`Kiosk ${kioskId.slice(0, 10)} dynamic fields:`, fieldsResponse.data.map(f => ({ type: f.objectType, nameValue: f.name?.value })));

                            for (const field of fieldsResponse.data) {
                                // Log all field types so we can see what's actually in the kiosk
                                console.log('Field:', field.objectType, '| name type:', field.name?.type, '| name value:', field.name?.value);
                                
                                // Accept any field that looks like it contains our NFT type
                                if (
                                    field.objectType?.includes('kiosk::Item') ||
                                    field.objectType?.includes('character_nft') ||
                                    field.objectType?.includes(KAPOGIAN_PACKAGE_ID)
                                ) {
                                    const nameValue = field.name?.value;
                                    const nftId = typeof nameValue === 'string'
                                        ? nameValue
                                        : (typeof nameValue === 'object' && nameValue !== null && typeof nameValue.id === 'string')
                                            ? nameValue.id
                                            : null;
                                    if (nftId) itemIds.push(nftId);
                                }
                            }

                        fieldCursor = fieldsResponse.nextCursor;
                        fieldHasNextPage = fieldsResponse.hasNextPage;
                    }

                    debugLines.push(`Kiosk ${kioskId.slice(0, 10)}... item IDs: ${itemIds.length}`);

                    if (itemIds.length === 0) continue;

                    const objects = await suiClient.multiGetObjects({
                        ids: itemIds,
                        options: { showContent: true, showType: true, showDisplay: true },
                    });

                    let foundInThisKiosk = 0;
                    for (const obj of objects) {
                        if (!obj.data) continue;
                        console.log('Object type:', obj.data.type);
                        if (!isKapogianTypeMatch(obj.data.type)) continue;

                        const fields = (obj.data.content as { fields?: Record<string, unknown> } | null)?.fields;
                        const displayData = (obj.data as any).display?.data;

                        const normalized = normalizeKapogianCollection([{
                            id: obj.data.objectId,
                            name:
                                displayData?.name ??
                                (typeof fields?.name === 'string' ? fields.name : undefined) ??
                                `Kapogian ${obj.data.objectId.slice(0, 6)}`,
                            imageUrl:
                                displayData?.image_url ??
                                displayData?.imageUrl ??
                                pickNftImageFromUnknown(fields) ??
                                (typeof fields?.image_url === 'string' ? fields.image_url : undefined),
                            generationLevel: fields?.generationLevel ?? fields?.generation ?? fields?.gen,
                            parentId: fields?.parentId ?? fields?.parent_id,
                            animalCount: extractCountFromFields(fields),
                        }])[0];

                        if (!normalized) continue;

                        allKapogians.push({
                            ...normalized,
                            animalCount: normalized.animalCount ?? 0,
                            maxAnimals: REMINT_MAX_ANIMALS_PER_KAPOGIAN,
                        });
                        foundInThisKiosk++;
                    }

                    debugLines.push(`Kapogians in kiosk ${kioskId.slice(0, 10)}...: ${foundInThisKiosk}`);
                }
            } else {
                debugLines.push('No kiosks found via KioskOwnerCap.');
            }

            // Step 3: Also check directly in wallet
            let directCursor: string | null | undefined = null;
            let directHasNextPage = true;

            while (directHasNextPage) {
                const directResponse = await suiClient.getOwnedObjects({
                    owner: account.address,
                    ...(KAPOGIAN_STRUCT_TYPE ? { filter: { StructType: KAPOGIAN_STRUCT_TYPE } } : {}),
                    options: { showContent: true, showType: true, showDisplay: true },
                    cursor: directCursor,
                    limit: 50,
                });

                console.log('Direct wallet objects found:', directResponse.data.length);

                for (const entry of directResponse.data) {
                    const objectData = entry.data;
                    if (!objectData || !isKapogianTypeMatch(objectData.type)) continue;

                    const fields = (objectData.content as { fields?: Record<string, unknown> } | null)?.fields;
                    const displayData = (objectData as any).display?.data;

                    const normalized = normalizeKapogianCollection([{
                        id: objectData.objectId,
                        name:
                            displayData?.name ??
                            (typeof fields?.name === 'string' ? fields.name : undefined) ??
                            `Kapogian ${objectData.objectId.slice(0, 6)}`,
                        imageUrl:
                            displayData?.image_url ??
                            displayData?.imageUrl ??
                            pickNftImageFromUnknown(fields),
                        generationLevel: fields?.generationLevel ?? fields?.generation ?? fields?.gen,
                        parentId: fields?.parentId ?? fields?.parent_id,
                        animalCount: extractCountFromFields(fields),
                    }])[0];

                    if (!normalized) continue;

                    allKapogians.push({
                        ...normalized,
                        animalCount: normalized.animalCount ?? 0,
                        maxAnimals: REMINT_MAX_ANIMALS_PER_KAPOGIAN,
                    });
                }

                directCursor = directResponse.nextCursor;
                directHasNextPage = directResponse.hasNextPage;
            }

            // Step 4: Deduplicate
            const deduped = new Map<string, KapogianNft>();
            for (const item of allKapogians) {
                if (!deduped.has(item.id)) deduped.set(item.id, item);
            }

            debugLines.push(`Final deduped Kapogians: ${deduped.size}`);
            setRemintDebugLines(debugLines);
            return Array.from(deduped.values());

        } catch (error) {
            console.error('fetchKapogianInventoryFromChain error:', error);
            debugLines.push(`Fetch error: ${getErrorMessage(error)}`);
            setRemintDebugLines(debugLines);
            return [];
        }
    }, [account?.address, extractCountFromFields, isKapogianTypeMatch, suiClient]);

    const resolveAnimalImageFromChain = useCallback(async (animal: AnimalData): Promise<string | null> => {
        const idCandidates = [animal.id, animal.objectId, animal.objectID, animal.ObjectID]
            .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
            .map((value) => value.trim());

        for (const objectId of idCandidates) {
            if (!/^0x[a-fA-F0-9]+$/.test(objectId)) continue;
            try {
                const object = await suiClient.getObject({ id: objectId, options: { showContent: true } });
                const content = object.data?.content as { fields?: Record<string, unknown> } | null;
                const fromFields = pickNftImageFromUnknown(content?.fields);
                if (fromFields) return fromFields;
                const fromContent = pickNftImageFromUnknown(content);
                if (fromContent) return fromContent;
            } catch (error) {
                console.error(`Failed to fetch on-chain object ${objectId}:`, error);
            }
        }

        const tag = typeof animal.tag === 'string' ? animal.tag.trim() : '';
        if (!tag) return null;
        const cachedImage = imageByTagCacheRef.current.get(tag);
        if (cachedImage) return cachedImage;
        if (!FARM_PACKAGE_ID) return null;

        try {
            const txResponses = await Promise.all([
                suiClient.queryTransactionBlocks({
                    filter: { MoveFunction: { package: FARM_PACKAGE_ID, module: 'farm', function: 'mint_and_list' } },
                    options: { showObjectChanges: true },
                    limit: 100,
                }),
                suiClient.queryTransactionBlocks({
                    filter: { MoveFunction: { package: FARM_PACKAGE_ID, module: 'farm', function: 'register_offspring' } },
                    options: { showObjectChanges: true },
                    limit: 100,
                }),
            ]);
            const createdIds = new Set<string>();
            txResponses.flatMap((r) => r.data).forEach((tx) => {
                tx.objectChanges?.forEach((change) => {
                    if (change.type === 'created' && change.objectType?.includes('FarmAnimal')) {
                        createdIds.add(change.objectId);
                    }
                });
            });
            if (createdIds.size === 0) return null;
            const objects = await suiClient.multiGetObjects({
                ids: Array.from(createdIds),
                options: { showContent: true },
            });
            for (const object of objects) {
                const content = object.data?.content as { fields?: Record<string, unknown> } | null;
                const fields = content?.fields as Record<string, unknown> | undefined;
                const objectTag = asNonEmptyString(fields?.real_tag_id);
                if (objectTag !== tag) continue;
                const image = pickNftImageFromUnknown(fields) ?? pickNftImageFromUnknown(content);
                if (image) {
                    imageByTagCacheRef.current.set(tag, image);
                    return image;
                }
            }
        } catch (error) {
            console.error('Failed to resolve animal image by tag from chain:', error);
        }
        return null;
    }, [suiClient]);

    const loadAnimalReports = useCallback(async (animal: AnimalData) => {
        const lookupValues = getAnimalLookupCandidates(animal);
        if (lookupValues.length === 0) {
            setAnimalReports([]);
            setPendingReport(null);
            return;
        }
        setIsLoadingReports(true);
        try {
            const snapshots = await Promise.all(
                lookupValues.flatMap((lookupValue) => [
                    getDocs(query(collection(db, 'daily_reports'), where('animalId', '==', lookupValue))),
                    getDocs(query(collection(db, 'daily_reports'), where('animalTag', '==', lookupValue))),
                ])
            );
            const reportsById = new Map<string, PendingReport>();
            for (const snapshot of snapshots) {
                for (const reportDoc of snapshot.docs) {
                    reportsById.set(reportDoc.id, { id: reportDoc.id, ...reportDoc.data() } as PendingReport);
                }
            }
            const reports = Array.from(reportsById.values()).sort(
                (a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0),
            );
            setAnimalReports(reports);
            const newestPending = reports.find((r) => r.player_confirmed !== true) ?? null;
            setPendingReport(newestPending);
        } catch (error) {
            console.error('Failed to load animal reports:', error);
            setAnimalReports([]);
        } finally {
            setIsLoadingReports(false);
        }
    }, [getAnimalLookupCandidates]);

    const openReportModal = useCallback(async () => {
        if (!animalStats) return;
        setIsReportModalOpen(true);
        await loadAnimalReports(animalStats);
    }, [animalStats, loadAnimalReports]);

    const handleApproveReport = useCallback(async (report: PendingReport) => {
        if (activeReportId) return;
        setActiveReportId(report.id);
        setUiMessage({ tone: 'info', text: 'Approving report...' });
        try {
            await updateDoc(doc(db, 'daily_reports', report.id), {
                player_confirmed: true,
                status: 'awaiting_blockchain_sync',
            });
            setUiMessage({ tone: 'success', text: 'Report approved and queued for blockchain sync.' });
            setAnimalReports((previous) =>
                previous.map((item) =>
                    item.id === report.id
                        ? { ...item, player_confirmed: true, status: 'awaiting_blockchain_sync' }
                        : item,
                ),
            );
            setPendingReport((current) => (current?.id === report.id ? null : current));
        } catch (error: unknown) {
            const message = getErrorMessage(error);
            console.error('Firebase Update Failed:', error);
            setUiMessage({ tone: 'error', text: `Approval failed: ${message}` });
        } finally {
            setActiveReportId(null);
        }
    }, [activeReportId]);

    const handleFeed = async () => {
        if (activeAction) return;
        if (!account?.address) return modalAlert.fire('Not Connected', 'Please connect your wallet first.', 'warning');
        if (!animalStats) return;
        const animalKey = getAnimalLookupKey(animalStats);
        if (!animalKey) {
            setUiMessage({ tone: 'error', text: 'Animal ID is missing. Re-open the animal and try again.' });
            return;
        }
        const result = await modalAlert.fire({
            title: `Feed ${animalStats.name}?`,
            text: `Send a feed request to the farm admin (${FEED_FEE_SUI} SUI).`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Yes, Feed',
        });
        if (!result.isConfirmed) return;
        setActiveAction('feed');
        setUiMessage({ tone: 'info', text: 'Submitting feed request...' });
        try {
            await addDoc(collection(db, 'feed_requests'), {
                animalId: animalKey,
                animalName: animalStats.name,
                animalTag: animalStats.tag,
                playerAddress: account.address,
                status: 'pending',
                paymentAmountSui: FEED_FEE_SUI,
                timestamp: Date.now(),
            });
            setUiMessage({ tone: 'success', text: `Feed request sent for ${animalStats.name}.` });
        } catch (error: unknown) {
            const message = getErrorMessage(error);
            console.error(error);
            setUiMessage({ tone: 'error', text: `Feed request failed: ${message}` });
        } finally {
            setActiveAction(null);
        }
    };

    const handleOpenRemintingStation = useCallback(async (incomingInventory: KapogianNft[] = []) => {
        console.log('OPEN REMINTING STATION CALLED, inventory:', incomingInventory.length, 'wallet:', account?.address);

        let nextInventory: KapogianNft[] = incomingInventory.map((item) => ({
            ...item,
            animalCount: item.animalCount ?? 0,
            maxAnimals: item.maxAnimals ?? REMINT_MAX_ANIMALS_PER_KAPOGIAN,
        }));

        if (nextInventory.length === 0) {
            setIsLoadingRemintInventory(true);
            try {
                nextInventory = await fetchKapogianInventoryFromChain();
            } catch (error) {
                console.error('Failed to fetch Kapogian inventory:', error);
                setRemintDebugLines((previous) => [...previous, `Fetch failed: ${getErrorMessage(error)}`]);
            } finally {
                setIsLoadingRemintInventory(false);
            }
        } else {
            setRemintDebugLines([`Kapogians provided by iframe payload: ${nextInventory.length}`]);
        }

        setKapogianInventory(nextInventory);
        setRemintStage('idle');
        setRemintStatusMessage(nextInventory.length === 0 ? 'No Kapogian NFT found in wallet or kiosks.' : null);
        setRemintTxDigest(null);
        setIsRemintModalOpen(true);
    }, [fetchKapogianInventoryFromChain, account?.address]);

    const handleRemintSubmit = useCallback(async (request: RemintRequest) => {
        if (isSubmittingRemint) return;
        if (!account?.address) {
            setRemintStage('error');
            setRemintStatusMessage('Connect your wallet first.');
            return;
        }
        if (!usdcCoinObjectId) {
            setRemintStage('error');
            setRemintStatusMessage('USDC coin object ID is missing.');
            return;
        }
        const selectedKapogian = kapogianInventory.find((item) => item.id === request.kapogianId);
        const currentAnimalCount = selectedKapogian?.animalCount ?? 0;
        const maxAnimals = selectedKapogian?.maxAnimals ?? REMINT_MAX_ANIMALS_PER_KAPOGIAN;
        if (currentAnimalCount >= maxAnimals) {
            setRemintStage('error');
            setRemintStatusMessage(`This Kapogian already has ${currentAnimalCount} animals. Max is ${maxAnimals}.`);
            return;
        }
        setIsSubmittingRemint(true);
        setRemintStage('signing');
        setRemintStatusMessage('Please confirm the 100 USDC remint transaction in your wallet.');
        setRemintTxDigest(null);
        try {
            const transaction = buildRemintTransaction({ sender: account.address, usdcCoinObjectId, request });
            const result = await signAndExecuteTransaction({ transaction });
            const digest = 'digest' in result && typeof result.digest === 'string' ? result.digest : null;
            setRemintStage('animating');
            setRemintStatusMessage('Kapogian entered the barn. Finalizing remint...');
            if (digest) setRemintTxDigest(digest);
            await new Promise((resolve) => setTimeout(resolve, 1400));
            setRemintStage('success');
            setRemintStatusMessage('Your new farm animal is ready.');
            await addDoc(collection(db, 'remint_requests'), {
                playerAddress: account.address,
                kapogianId: request.kapogianId,
                animalType: request.animalType,
                paymentAmountUsdc: REMINT_PRICE_USDC_RAW,
                txDigest: digest,
                status: 'submitted',
                timestamp: Date.now(),
            });
            if (iframeRef.current?.contentWindow) {
                iframeRef.current.contentWindow.postMessage({
                    type: 'REMINT_SUCCESS',
                    payload: { kapogianId: request.kapogianId, animalType: request.animalType, txDigest: digest },
                }, '*');
            }
            setKapogianInventory((previous) =>
                previous.map((item) => {
                    if (item.id !== request.kapogianId) return item;
                    return { ...item, animalCount: (item.animalCount ?? 0) + 1 };
                }),
            );
        } catch (error: unknown) {
            const message = getErrorMessage(error);
            setRemintStage('error');
            setRemintStatusMessage(message);
        } finally {
            setIsSubmittingRemint(false);
        }
    }, [account?.address, isSubmittingRemint, kapogianInventory, signAndExecuteTransaction, usdcCoinObjectId]);

    useEffect(() => {
        const handleIframeMessage = (event: MessageEvent) => {
            if (event.data && event.data.type === 'UPDATE_ANIMAL_UI') {
                if (!account?.address) return;
                const normalized = normalizeAnimalPayload(event.data.payload);
                if (!normalized) {
                    console.warn('Invalid animal payload received from iframe:', event.data.payload);
                    return;
                }
                setAnimalStats(normalized);
                setPendingReport(null);
                setAnimalReports([]);
                setIsReportModalOpen(false);
                setUiMessage(null);
                setIsModalOpen(true);
            }
            if (event.data && event.data.type === 'OPEN_REMINTING_STATION') {
                const inventory = normalizeKapogianCollection(event.data.payload?.kapogians);
                const incomingUsdcCoinId = asNonEmptyString(event.data.payload?.usdcCoinObjectId);
                if (incomingUsdcCoinId) setUsdcCoinObjectId(incomingUsdcCoinId);
                void handleOpenRemintingStation(inventory);
            }
            if (event.data && event.data.type === 'GAME_READY') {
                injectWalletAddress();
            }
        };
        window.addEventListener('message', handleIframeMessage);
        return () => window.removeEventListener('message', handleIframeMessage);
    }, [account?.address, handleOpenRemintingStation, injectWalletAddress]);

    useEffect(() => {
        if (account?.address) return;
        setIsModalOpen(false);
        setIsReportModalOpen(false);
        setAnimalStats(null);
        setPendingReport(null);
        setAnimalReports([]);
        setUiMessage(null);
    }, [account?.address]);

    useEffect(() => {
        if (account?.address) {
            injectWalletAddress();
            const timer1 = setTimeout(() => injectWalletAddress(), 1000);
            const timer2 = setTimeout(() => injectWalletAddress(), 3000);
            return () => { clearTimeout(timer1); clearTimeout(timer2); };
        }
    }, [account?.address, injectWalletAddress]);

    useEffect(() => {
        const preventScroll = (e: KeyboardEvent) => {
            const scrollKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'PageUp', 'PageDown', 'End', 'Home'];
            if (scrollKeys.includes(e.key) && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
                e.preventDefault();
                iframeRef.current?.focus();
            }
        };
        window.addEventListener('keydown', preventScroll, { passive: false });
        return () => window.removeEventListener('keydown', preventScroll);
    }, []);

    useEffect(() => {
        if (!isModalOpen || !animalStats) {
            setResolvedAnimalImage(null);
            setIsResolvingAnimalImage(false);
            return;
        }
        const directImage = pickNftImageFromUnknown(animalStats);
        setResolvedAnimalImage(directImage);
        if (directImage) {
            setIsResolvingAnimalImage(false);
            return;
        }
        let cancelled = false;
        const resolveFallbackImage = async () => {
            setIsResolvingAnimalImage(true);
            try {
                const chainImage = await resolveAnimalImageFromChain(animalStats);
                if (!cancelled && chainImage) {
                    setResolvedAnimalImage(chainImage);
                    return;
                }
            } catch (error) {
                console.error('Failed to resolve animal image:', error);
            } finally {
                if (!cancelled) setIsResolvingAnimalImage(false);
            }
        };
        resolveFallbackImage();
        return () => { cancelled = true; };
    }, [animalStats, isModalOpen, resolveAnimalImageFromChain]);

    return (
        <div style={{
            fontFamily: theme.bodyFont,
            backgroundColor: 'transparent',
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '20px 80px 40px 80px',
        }}>
            <div style={{
                width: gameOuterWidth,
                maxWidth: '100%',
                marginBottom: '12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '16px',
            }}>
                <div style={{
                    fontFamily: theme.titleFont,
                    color: '#1a365d',
                    fontSize: '2rem',
                    fontWeight: 800,
                    letterSpacing: '1.5px',
                    textShadow: '0 2px 0 rgba(255,255,255,0.85)',
                    lineHeight: 1,
                }}>
                    KAPOGIAN FARM
                </div>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                    <button
                        onClick={() => { void handleOpenRemintingStation(); }}
                        style={{
                            marginRight: '10px',
                            borderRadius: '10px',
                            border: '1px solid #2162b5',
                            background: 'linear-gradient(180deg, #6eb8ff 0%, #3989ea 100%)',
                            color: '#eef6ff',
                            fontWeight: 800,
                            padding: '9px 12px',
                        }}
                        disabled={!isWalletConnected}
                    >
                        Reminting Station
                    </button>
                    <ConnectButton />
                </div>
            </div>

            <div style={{
                position: 'relative',
                borderRadius: '28px',
                padding: '14px',
                width: gameOuterWidth,
                height: 720 * scaleFactor + frameThickness * 2 + 28,
                background: 'linear-gradient(180deg, rgba(194, 235, 255, 0.8) 0%, rgba(239, 250, 255, 0.9) 100%)',
                boxShadow: '0 16px 45px rgba(0, 0, 0, 0.22)',
                marginBottom: '8px',
            }}>
                <div style={{
                    position: 'absolute', top: '14px', left: '14px', right: '14px', bottom: '14px',
                    borderRadius: '22px', pointerEvents: 'none',
                    background: `
                        radial-gradient(circle at 16% 22%, rgba(255,255,255,0.85) 0 28px, rgba(255,255,255,0) 31px),
                        radial-gradient(circle at 72% 16%, rgba(255,255,255,0.7) 0 24px, rgba(255,255,255,0) 27px),
                        radial-gradient(circle at 84% 74%, rgba(255,255,255,0.65) 0 20px, rgba(255,255,255,0) 24px)
                    `,
                }} />
                <div style={{
                    position: 'relative', overflow: 'hidden', borderRadius: '20px', padding: `${frameThickness}px`,
                    width: 1280 * scaleFactor + frameThickness * 2, height: 720 * scaleFactor + frameThickness * 2,
                    background: `
                        linear-gradient(180deg, rgba(255, 243, 214, 0.22), rgba(255, 243, 214, 0.06)),
                        repeating-linear-gradient(135deg, #5d3a20 0px, #5d3a20 8px, #6f4727 8px, #6f4727 16px, #7a512f 16px, #7a512f 24px)
                    `,
                    border: '3px solid #3d2513',
                    boxShadow: 'inset 0 0 0 2px rgba(255, 235, 188, 0.25), 0 12px 26px rgba(0, 0, 0, 0.2)',
                }}>
                    <div style={{
                        width: '1280px', height: '720px', transform: `scale(${scaleFactor})`,
                        transformOrigin: 'top left', borderRadius: '16px', overflow: 'hidden',
                        boxShadow: '0px 10px 40px rgba(0,0,0,0.4)', backgroundColor: '#000',
                    }}>
                        <iframe
                            ref={iframeRef} src={isWalletConnected ? gameUrl : 'about:blank'}
                            width="1280" height="720" title="Kapogian Farm"
                            style={{ border: 'none', display: 'block' }}
                        />
                        {!isWalletConnected && (
                            <div style={{
                                position: 'absolute', inset: 0, display: 'flex',
                                alignItems: 'center', justifyContent: 'center',
                                background: 'linear-gradient(180deg, rgba(2, 6, 23, 0.72) 0%, rgba(15, 23, 42, 0.72) 100%)',
                                zIndex: 5, color: '#e2e8f0', textAlign: 'center', padding: '28px',
                            }}>
                                <div>
                                    <div style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '8px' }}>Wallet Required</div>
                                    <div style={{ fontSize: '1rem', opacity: 0.95 }}>Connect your wallet first to start the game.</div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <AnimalDetailsModal
                isOpen={isModalOpen}
                animalStats={animalStats}
                animalImage={resolvedAnimalImage}
                isResolvingAnimalImage={isResolvingAnimalImage}
                uiMessage={uiMessage}
                isLoadingReports={isLoadingReports}
                hasPendingReport={Boolean(pendingReport)}
                onClose={() => setIsModalOpen(false)}
                onFeed={handleFeed}
                onOpenReports={openReportModal}
                isFeedBusy={activeAction !== null}
            />
            <ReportsModal
                isOpen={isReportModalOpen}
                animalStats={animalStats}
                reports={animalReports}
                isLoadingReports={isLoadingReports}
                activeReportId={activeReportId}
                onClose={() => setIsReportModalOpen(false)}
                onApproveReport={handleApproveReport}
            />
            <RemintingStationModal
                isOpen={isRemintModalOpen}
                inventory={kapogianInventory}
                animalOptions={remintAnimalOptions}
                isLoadingInventory={isLoadingRemintInventory}
                maxAnimalsPerKapogian={REMINT_MAX_ANIMALS_PER_KAPOGIAN}
                isSubmitting={isSubmittingRemint}
                statusMessage={remintStatusMessage}
                txDigest={remintTxDigest}
                debugLines={remintDebugLines}
                onClose={() => { if (!isSubmittingRemint) setIsRemintModalOpen(false); }}
                onSubmit={handleRemintSubmit}
            />
        </div>
    );
}