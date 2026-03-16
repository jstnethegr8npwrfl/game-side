export interface AnimalData {
    id?: string;
    objectId?: string;
    objectID?: string;
    ObjectID?: string;
    name: string;
    tag: string;
    species: string;
    gender: string;
    health: string;
    lineage: string;
    birth: string;
    weight: number;
    image_url?: string;
    imageUrl?: string;
    nftImage?: string;
    image?: string;
    img?: string;
    nft_image?: string;
    nft_image_url?: string;
}

export interface PendingReport {
    id: string;
    weight?: number | string;
    health?: string;
    feed?: number | string;
    timestamp?: number;
    image_url?: string;
    imageUrl?: string;
    nftImage?: string;
    reportImage?: string;
    photoUrl?: string;
    image?: string;
    img?: string;
    report_image?: string;
    animal_image_url?: string;
    nft_image?: string;
    nft_image_url?: string;
    player_confirmed?: boolean;
    animalName?: string;
    animalTag?: string;
    status?: string;
}

export type ActionKind = 'feed' | 'check' | 'approve';

export type UiMessage = {
    tone: 'info' | 'success' | 'error';
    text: string;
};

export interface KapogianNft {
    id: string;
    name: string;
    imageUrl?: string;
    generationLevel?: number;
    parentId?: string;
    animalCount?: number;
    maxAnimals?: number;
}

export interface RemintAnimalOption {
    id: string;
    label: string;
    animalType: number;
    emoji: string;
    color: string;
}

export interface RemintRequest {
    kapogianId: string;
    animalType: number;
    paymentAmountUsdc: number;
}

export type RemintStage = 'idle' | 'signing' | 'animating' | 'success' | 'error';
