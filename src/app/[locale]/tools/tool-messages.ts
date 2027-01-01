export interface RawTransactionDecoderMessages {
  privacyNotice: string;
  inputLabel: string;
  inputPlaceholder: string;
  networkLabel: string;
  decodeButton: string;
  clearButton: string;
  resultLabel: string;
  versionLabel: string;
  sizeLabel: string;
  sizeValue: string;
  transparentInputs: string;
  transparentOutputs: string;
  orchardActions: string;
  ironwoodActions: string;
  saplingSpends: string;
  saplingOutputs: string;
  sproutJoinSplits: string;
  postQuantumInputs: string;
  postQuantumOutputs: string;
  showDecodedFields: string;
  errors: {
    invalidHex: string;
    tooShort: string;
    tooLarge: string;
    unsupportedVersion: string;
    trailingData: string;
    malformed: string;
    decodeFailed: string;
  };
}

export interface MemoDecryptorMessages {
  privacyNotice: string;
  transactionSource: string;
  transactionIdSource: string;
  rawHexSource: string;
  txidLabel: string;
  rawHexLabel: string;
  viewingKeyLabel: string;
  submitButton: string;
  submitting: string;
  amountReceived: string;
  decryptedMemoLabel: string;
  emptyMemo: string;
  errors: {
    missingKey: string;
    rawHexTooLarge: string;
    invalidTxid: string;
    transactionNotFound: string;
    transactionFetchFailed: string;
    invalidApiResponse: string;
    invalidKey: string;
    decryptFailed: string;
  };
}

export interface ToolsPageMessages {
  rawTransactionDecoder: RawTransactionDecoderMessages;
  memoDecryptor: MemoDecryptorMessages;
}
