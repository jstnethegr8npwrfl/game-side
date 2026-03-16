import { Transaction } from '@mysten/sui/transactions';
import type { RemintRequest } from '../types/animal';

const REMINT_PRICE_USDC = 100;
export const REMINT_MAX_ANIMALS_PER_KAPOGIAN = 5;

export const REMINT_PRICE_USDC_RAW = REMINT_PRICE_USDC;

export function getUsdcDecimals(): number {
    return Number(import.meta.env.VITE_USDC_DECIMALS ?? 6);
}

export function getUsdcAmountForRemint(): bigint {
    const decimals = getUsdcDecimals();
    return BigInt(REMINT_PRICE_USDC) * (10n ** BigInt(decimals));
}

export function getRemintTarget(): string {
    const packageId = (import.meta.env.VITE_FARM_PACKAGE_ID ?? '').trim();
    const moduleName = (import.meta.env.VITE_FARM_MODULE_NAME ?? 'farm').trim();
    const functionName = (import.meta.env.VITE_REMINT_FUNCTION_NAME ?? 'mint_farm_nft').trim();

    if (!packageId) {
        throw new Error('Missing VITE_FARM_PACKAGE_ID in environment.');
    }

    return `${packageId}::${moduleName}::${functionName}`;
}

export function buildRemintTransaction(params: {
    sender: string;
    usdcCoinObjectId: string;
    request: RemintRequest;
}): Transaction {
    const tx = new Transaction();

    tx.setSender(params.sender);

    const usdcAmount = getUsdcAmountForRemint();
    const expectedPrice = getUsdcAmountForRemint();
    if (usdcAmount !== expectedPrice) {
        throw new Error('Unexpected USDC amount mismatch for remint price.');
    }

    tx.moveCall({
        target: getRemintTarget(),
        arguments: [
            tx.object(params.usdcCoinObjectId),
            tx.pure.id(params.request.kapogianId),
            tx.pure.u8(params.request.animalType),
        ],
    });

    return tx;
}
