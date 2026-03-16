import type { AnimalData, KapogianNft } from '../types/animal';

function asNumber(value: unknown): number | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }

    if (typeof value === 'string') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) {
            return parsed;
        }
    }

    return undefined;
}

function pickAnimalCountFromUnknown(source: unknown): number | undefined {
    if (!source || typeof source !== 'object') {
        return undefined;
    }

    const record = source as Record<string, unknown>;
    const directKeys = [
        'animalCount',
        'animal_count',
        'animals_count',
        'offspringCount',
        'offspring_count',
        'farmAnimalCount',
        'farm_animal_count',
        'count',
    ];

    for (const key of directKeys) {
        const resolved = asNumber(record[key]);
        if (resolved !== undefined) {
            return resolved;
        }
    }

    const collectionKeys = ['animals', 'offspring', 'farmAnimals', 'farm_animals'];
    for (const key of collectionKeys) {
        const value = record[key];
        if (Array.isArray(value)) {
            return value.length;
        }
    }

    const nestedKeys = ['fields', 'value', 'metadata', 'payload', 'details'];
    for (const key of nestedKeys) {
        const resolved = pickAnimalCountFromUnknown(record[key]);
        if (resolved !== undefined) {
            return resolved;
        }
    }

    return undefined;
}

export function getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    return 'Unexpected error.';
}

export function asNonEmptyString(value: unknown): string | null {
    if (typeof value !== 'string') {
        return null;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
}

export function isMeaningfulLookupValue(value: string | null | undefined): value is string {
    if (!value) {
        return false;
    }

    const normalized = value.trim().toLowerCase();
    if (!normalized) {
        return false;
    }

    return normalized !== 'n/a' && normalized !== 'na' && normalized !== 'unknown' && normalized !== 'unknown name';
}

export function pickImageFromUnknown(source: unknown): string | null {
    if (!source || typeof source !== 'object') {
        return null;
    }

    const record = source as Record<string, unknown>;
    const imageKeys = [
        'image_url',
        'imageUrl',
        'nftImage',
        'reportImage',
        'photoUrl',
        'image',
        'img',
        'nft_image',
        'nft_image_url',
        'report_image',
        'animal_image_url',
    ];

    for (const key of imageKeys) {
        const resolved = asNonEmptyString(record[key]);
        if (resolved) {
            return resolved;
        }
    }

    const nestedKeys = ['animal', 'nft', 'metadata', 'payload', 'details', 'report'];
    for (const nestedKey of nestedKeys) {
        const nestedResolved = pickImageFromUnknown(record[nestedKey]);
        if (nestedResolved) {
            return nestedResolved;
        }
    }

    return null;
}

export function pickNftImageFromUnknown(source: unknown): string | null {
    if (!source || typeof source !== 'object') {
        return null;
    }

    const record = source as Record<string, unknown>;
    const nftImageKeys = [
        'image_url',
        'imageUrl',
        'nftImage',
        'nft_image',
        'nft_image_url',
        'animal_image_url',
        'image',
        'img',
    ];

    for (const key of nftImageKeys) {
        const resolved = asNonEmptyString(record[key]);
        if (resolved) {
            return resolved;
        }
    }

    const nestedKeys = ['animal', 'nft', 'metadata', 'payload', 'details'];
    for (const nestedKey of nestedKeys) {
        const nestedResolved = pickNftImageFromUnknown(record[nestedKey]);
        if (nestedResolved) {
            return nestedResolved;
        }
    }

    return null;
}

export function normalizeAnimalPayload(payload: unknown): AnimalData | null {
    if (!payload || typeof payload !== 'object') {
        return null;
    }

    const source = payload as Record<string, unknown>;
    const name = asNonEmptyString(source.name) ?? asNonEmptyString(source.AnimalName) ?? 'Unknown Name';
    const tag = asNonEmptyString(source.tag) ?? asNonEmptyString(source.TagID) ?? 'N/A';
    const species = asNonEmptyString(source.species) ?? asNonEmptyString(source.Species) ?? 'Unknown';
    const gender = asNonEmptyString(source.gender) ?? asNonEmptyString(source.Gender) ?? 'Unknown';
    const health = asNonEmptyString(source.health) ?? asNonEmptyString(source.Health) ?? 'Healthy';
    const lineage = asNonEmptyString(source.lineage) ?? asNonEmptyString(source.Lineage) ?? 'Gen 0';
    const birth = asNonEmptyString(source.birth) ?? asNonEmptyString(source.BirthDate) ?? 'Unknown';
    const rawWeight = source.weight ?? source.Weight;
    const weight = typeof rawWeight === 'number' ? rawWeight : Number(rawWeight ?? 0) || 0;

    const image =
        pickNftImageFromUnknown(source) ??
        asNonEmptyString(source.ImageURL) ??
        asNonEmptyString(source.imageURL) ??
        asNonEmptyString(source.NFTImage) ??
        undefined;

    return {
        id: asNonEmptyString(source.id) ?? asNonEmptyString(source.animalId) ?? undefined,
        objectId:
            asNonEmptyString(source.objectId) ??
            asNonEmptyString(source.ObjectId) ??
            asNonEmptyString(source.object_id) ??
            asNonEmptyString(source.animalObjectId) ??
            asNonEmptyString(source.AnimalObjectId) ??
            undefined,
        objectID:
            asNonEmptyString(source.objectID) ??
            asNonEmptyString(source.animalObjectID) ??
            asNonEmptyString(source.AnimalObjectID) ??
            undefined,
        ObjectID: asNonEmptyString(source.ObjectID) ?? undefined,
        name,
        tag,
        species,
        gender,
        health,
        lineage,
        birth,
        weight,
        image_url: image,
    };
}

export function normalizeKapogianPayload(payload: unknown): KapogianNft | null {
    if (!payload || typeof payload !== 'object') {
        return null;
    }

    const source = payload as Record<string, unknown>;
    const id =
        asNonEmptyString(source.id) ??
        asNonEmptyString(source.objectId) ??
        asNonEmptyString(source.objectID) ??
        asNonEmptyString(source.kapogianId);

    if (!id) {
        return null;
    }

    const name =
        asNonEmptyString(source.name) ??
        asNonEmptyString(source.kapogianName) ??
        asNonEmptyString(source.title) ??
        `Kapogian ${id.slice(0, 6)}`;

    return {
        id,
        name,
        imageUrl: pickNftImageFromUnknown(source) ?? undefined,
        generationLevel: asNumber(source.generationLevel ?? source.generation ?? source.gen),
        parentId: asNonEmptyString(source.parentId) ?? asNonEmptyString(source.parent_id) ?? undefined,
        animalCount: pickAnimalCountFromUnknown(source),
    };
}

export function normalizeKapogianCollection(payload: unknown): KapogianNft[] {
    if (!Array.isArray(payload)) {
        return [];
    }

    return payload
        .map((entry) => normalizeKapogianPayload(entry))
        .filter((entry): entry is KapogianNft => Boolean(entry));
}
