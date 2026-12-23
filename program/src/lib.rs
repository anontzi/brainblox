//! Brainblox PQ: keeps a model on Solana devnet one piece at a time, and refuses any piece
//! whose ML-DSA-44 (FIPS 204) signature does not verify on chain.
//!
//! Instructions
//! - 0 Register  accounts: [key (writable, owned by this program)]  data: 0 | public key (1,312 bytes)
//!   Prepares the key once into the account so every later check is cheap. A key account can be set only once.
//! - 1 Store     accounts: [key]  data: 1 | "brainblox" | index u32 | total u32 | signature (2,420 bytes) | piece
//!   Verifies the signature over "brainblox" | index | total | sha256(piece) with the registered key.
//!   The transaction fails, and nothing is kept, if it does not verify.
#![no_std]

use pinocchio::{
    account_info::AccountInfo, log::{sol_log, sol_log_64}, no_allocator, nostd_panic_handler, program_entrypoint,
    program_error::ProgramError, pubkey::Pubkey, ProgramResult,
};
use solana_ml_dsa::ml_dsa_44::{PreparedVerifyingKey, Signature, VerifyingKey, PUBLIC_KEY_LEN, SIGNATURE_LEN};

program_entrypoint!(process, 2);
no_allocator!();
nostd_panic_handler!();

const LABEL: &[u8; 9] = b"brainblox";
const PREPARED: usize = PreparedVerifyingKey::<false>::BYTE_LEN;
/// A key account: the prepared key, then one byte that is 1 once the key is set.
pub const KEY_ACCOUNT_LEN: usize = PREPARED + 8;
const HEAD: usize = 1 + LABEL.len() + 8;

#[repr(u32)]
enum Fail {
    BadInstruction = 1,
    BadKeyAccount,
    KeyAlreadySet,
    KeyNotSet,
    BadSignature,
}
impl From<Fail> for ProgramError {
    fn from(f: Fail) -> Self { ProgramError::Custom(f as u32) }
}

fn process(program_id: &Pubkey, accounts: &[AccountInfo], data: &[u8]) -> ProgramResult {
    let key = accounts.first().ok_or(Fail::BadKeyAccount)?;
    if !key.is_owned_by(program_id) || key.data_len() != KEY_ACCOUNT_LEN {
        return Err(Fail::BadKeyAccount.into());
    }
    match data.first() {
        Some(0) => register(key, &data[1..]),
        Some(1) => store(key, data),
        _ => Err(Fail::BadInstruction.into()),
    }
}

fn register(key: &AccountInfo, public_key: &[u8]) -> ProgramResult {
    if !key.is_writable() || public_key.len() != PUBLIC_KEY_LEN {
        return Err(Fail::BadInstruction.into());
    }
    let mut bytes = key.try_borrow_mut_data()?;
    if bytes[PREPARED] != 0 {
        return Err(Fail::KeyAlreadySet.into());
    }
    let public_key = VerifyingKey::<false>::ref_from_bytes(public_key).map_err(|_| Fail::BadInstruction)?;
    let prepared = PreparedVerifyingKey::<false>::mut_from_bytes(&mut bytes[..PREPARED]).map_err(|_| Fail::BadKeyAccount)?;
    public_key.prepare_into(prepared);
    bytes[PREPARED] = 1;
    sol_log("brainblox | ML-DSA-44 key registered");
    Ok(())
}

fn store(key: &AccountInfo, data: &[u8]) -> ProgramResult {
    if data.len() <= HEAD + SIGNATURE_LEN || &data[1..1 + LABEL.len()] != LABEL {
        return Err(Fail::BadInstruction.into());
    }
    let numbers = &data[1 + LABEL.len()..HEAD];
    let signature = &data[HEAD..HEAD + SIGNATURE_LEN];
    let piece = &data[HEAD + SIGNATURE_LEN..];

    // the signed message: label, index and total, then the piece's sha256
    let mut message = [0u8; 9 + 8 + 32];
    message[..9].copy_from_slice(LABEL);
    message[9..17].copy_from_slice(numbers);
    sha256(piece, &mut message[17..]);

    let bytes = key.try_borrow_data()?;
    if bytes[PREPARED] != 1 {
        return Err(Fail::KeyNotSet.into());
    }
    let prepared = PreparedVerifyingKey::<false>::ref_from_bytes(&bytes[..PREPARED]).map_err(|_| Fail::BadKeyAccount)?;
    let signature = Signature::ref_from_bytes(signature).map_err(|_| Fail::BadInstruction)?;
    prepared.verify(&message, signature).map_err(|_| Fail::BadSignature)?;

    let index = u32::from_le_bytes([numbers[0], numbers[1], numbers[2], numbers[3]]);
    let total = u32::from_le_bytes([numbers[4], numbers[5], numbers[6], numbers[7]]);
    sol_log("brainblox | Qwen3.5-0.8B piece | ML-DSA-44 signature verified on chain | github.com/anontzi/brainblox");
    sol_log_64(index as u64 + 1, total as u64, piece.len() as u64, 0, 0);
    Ok(())
}

#[cfg(target_os = "solana")]
fn sha256(data: &[u8], out: &mut [u8]) {
    let vals: [&[u8]; 1] = [data];
    unsafe { pinocchio::syscalls::sol_sha256(vals.as_ptr() as *const u8, 1, out.as_mut_ptr()) };
}
#[cfg(not(target_os = "solana"))]
fn sha256(_: &[u8], _: &mut [u8]) {
    unimplemented!("only on chain")
}
