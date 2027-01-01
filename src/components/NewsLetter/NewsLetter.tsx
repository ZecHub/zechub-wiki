"use client";

import React, { useRef, useState } from "react";
import QRCodeComponent from "@/components/QRComponent/QRCodeComponent";
import { useLanguage } from "@/context/LanguageContext";

const NewsLetter: React.FC = () => {
  const { t } = useLanguage();
  const s = t?.components?.newsletter ?? {};
  const [loading, setLoading] = useState(false);
  const [unifiedAddress, setUnifiedAddress] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Ecosystem News");
  const [isValidAddress, setIsValidAddress] = useState(false);
  const subscriptionQrRef = useRef<HTMLCanvasElement>(null);
  const unsubscribeQrRef = useRef<HTMLCanvasElement>(null);

  // Subscription Data
  const [subscriptionData, setSubscriptionData] = useState<{ memo: string; amount: number } | null>(null);

  // Unsubscribe State
  const [showUnsubscribe, setShowUnsubscribe] = useState(false);
  const [unsubscribeAddress, setUnsubscribeAddress] = useState("");
  const [isValidUnsubAddress, setIsValidUnsubAddress] = useState(false);
  const [unsubscribeData, setUnsubscribeData] = useState<{ memo: string; amount: number } | null>(null);

  // A generated QR carries the address and topic it was built from. Drop it as
  // soon as either changes, so it can never pay for the previous choice.
  const handleCategoryChange = (category: string) => {
    if (category === selectedCategory) return;
    setSelectedCategory(category);
    setSubscriptionData(null);
  };

  // Validate Subscription Address
  const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const address = e.target.value.trim();
    if (address === unifiedAddress) return;
    setUnifiedAddress(address);
    setIsValidAddress(/^u|^z/.test(address));
    setSubscriptionData(null);
  };

  // Validate Unsubscription Address
  const handleUnsubscribeAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const address = e.target.value.trim();
    if (address === unsubscribeAddress) return;
    setUnsubscribeAddress(address);
    setIsValidUnsubAddress(/^u|^z/.test(address));
    setUnsubscribeData(null);
  };

  // Subscribe Function
  const handleSubmit = () => {
    if (!isValidAddress) {
      alert(s.invalidAddressAlert ?? "Please enter a valid shielded Zcash address.");
      return;
    }
    const memoText = `Subscription: ${selectedCategory} | Address: ${unifiedAddress}`;
    // Subscription fee is 0.05 ZEC
    setSubscriptionData({
      memo: memoText,
      amount: 0.05,
    });
  };

  // Unsubscribe Function
  const handleUnsubscribe = () => {
    if (!isValidUnsubAddress) {
      alert(s.invalidAddressAlert ?? "Please enter a valid shielded Zcash address.");
      return;
    }
    const memoText = `UNSUBSCRIBE | Address: ${unsubscribeAddress}`;
    // Unsubscription fee is 0.0001 ZEC
    setUnsubscribeData({
      memo: memoText,
      amount: 0.0001,
    });
  };

  // Function to Download QR Code
  const downloadQRCode = (canvas: HTMLCanvasElement | null, filename: string) => {
    if (canvas) {
      const image = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = image;
      link.download = filename;
      link.click();
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 dark:bg-slate-900 p-6">
      <h1 className="text-3xl font-bold mb-4 text-center">{s.title ?? "ZecHub Shielded Newsletter"}</h1>
      <p className="text-gray-700 dark:text-gray-300 text-center mb-4">
        {s.subtitle ?? "Subscribe to updates by entering your Unified Address."}
      </p>
      <p className="text-gray-600 dark:text-gray-400 text-center mb-8">
        <strong>{s.feeLine ?? "A one-time 0.05 ZEC subscription fee"}</strong> {s.feeLineRest ?? "is required to cover transaction costs."}
      </p>
      {/* Category Selection Buttons */}
      <div className="space-y-4 md:space-x-4 space-x-2">
        <button
          onClick={() => handleCategoryChange("Ecosystem News")}
          className={`cursor-pointer md:px-6 px-4 py-2 font-semibold rounded-lg ${
            selectedCategory !== "Ecosystem News"
              ? "bg-gray-200 dark:bg-gray-700 text-black dark:text-white"
              : "bg-brand text-on-brand"
          }`}
        >
          📰 {s.categoryEcosystem ?? "Ecosystem News"}
        </button>
        <button
          onClick={() => handleCategoryChange("Network Stats")}
          className={`cursor-pointer md:px-6 px-4 py-2 font-semibold rounded-lg ${
            selectedCategory !== "Network Stats"
              ? "bg-gray-200 dark:bg-gray-700 text-black dark:text-white"
              : "bg-brand text-on-brand"
          }`}
        >
          📊 {s.categoryStats ?? "Network Stats"}
        </button>
      </div>

      {/* Address Input */}
      <input
        type="text"
        placeholder={s.addressPlaceholder ?? "Enter your Zcash Unified Address"}
        value={unifiedAddress}
        onChange={handleAddressChange}
        className={`w-full max-w-md mt-6 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 bg-white dark:bg-gray-800 text-black dark:text-white ${
          isValidAddress ? "focus:ring-green-500 border-green-500" : "focus:ring-red-500 border-red-500"
        }`}
      />
      {unifiedAddress && !isValidAddress && (
        <p className="text-red-500 mt-2 text-sm">
          {s.invalidAddressInline ?? 'Invalid address. Must start with "u" or "z".'}
        </p>
      )}

      {/* Subscribe Button */}
      <button
        onClick={handleSubmit}
        className={`mt-4 px-6 py-2 font-semibold rounded-lg ${
          isValidAddress
            ? "cursor-pointer bg-purple-600 text-white hover:bg-purple-700"
            : "bg-gray-300 text-gray-500 cursor-not-allowed"
        }`}
        disabled={!isValidAddress || loading}
      >
        {loading ? (s.generating ?? "Generating...") : (s.subscribe ?? "Subscribe")}
      </button>

      {/* QR Code Display for Subscription */}
      {subscriptionData && (
        <div className="mt-6 text-center">
          <QRCodeComponent
            canvasRef={subscriptionQrRef}
            amount={subscriptionData.amount}
            memo={subscriptionData.memo}
          />
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
            <strong>{s.doNotEditMemo ?? "Do not edit the memo generated in your wallet."}</strong>
          </p>
          <button
            onClick={() => downloadQRCode(subscriptionQrRef.current, "subscription_qr.png")}
            className="cursor-pointer mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            {s.downloadQR ?? "Download QR Code"}
          </button>
        </div>
      )}

      {/* Information Boxes */}
      <div className="mt-16 w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-lg">
          <h2 className="text-xl font-bold mb-2 text-brand">{s.box1Title ?? "What is This Service?"}</h2>
          <p className="text-gray-700 dark:text-gray-300">
            {s.box1Desc ?? "Receive Zcash ecosystem news and network stats directly via the Zcash network using encrypted memos."}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-lg">
          <h2 className="text-xl font-bold mb-2 text-brand">{s.box2Title ?? "How It Works"}</h2>
          <p className="text-gray-700 dark:text-gray-300">
            {s.box2DescPre ?? "We send newsletters once per week to multiple recipients in one shielded transaction using the"}{" "}
            <strong>z_sendmany</strong> {s.box2DescPost ?? "RPC method."}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-lg">
          <h2 className="text-xl font-bold mb-2 text-brand">{s.box3Title ?? "How to Receive Updates"}</h2>
          <p className="text-gray-700 dark:text-gray-300">
            {s.box3DescPre ?? "Enter your"} <strong>{s.box3DescBold ?? "shielded Zcash address"}</strong>. {s.box3DescPost ?? "Weekly updates delivered on-chain. No email required."}
          </p>
        </div>
      </div>

      {/* Unsubscribe Section (without fee info) */}
      <div className="mt-16">
        <button
          onClick={() => setShowUnsubscribe(!showUnsubscribe)}
          className="cursor-pointer px-6 py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700"
        >
          {showUnsubscribe ? (s.cancelUnsubscribe ?? "Cancel Unsubscribe") : (s.unsubscribe ?? "Unsubscribe")}
        </button>
      </div>

      {showUnsubscribe && (
        <div className="mt-6 text-center">
          <input
            type="text"
            placeholder={s.unsubscribePlaceholder ?? "Enter your Unified Address to unsubscribe"}
            value={unsubscribeAddress}
            onChange={handleUnsubscribeAddressChange}
            className="w-full max-w-md px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-black dark:text-white"
          />
          <button
            onClick={handleUnsubscribe}
            className="mt-4 px-6 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 disabled:cursor-not-allowed cursor-pointer"
            disabled={!isValidUnsubAddress}
          >
            {s.confirmUnsubscribe ?? "Confirm Unsubscribe"}
          </button>
          {unsubscribeData && (
            <div className="mt-6">
              <QRCodeComponent
                canvasRef={unsubscribeQrRef}
                amount={unsubscribeData.amount}
                memo={unsubscribeData.memo}
              />
              <button
                onClick={() => downloadQRCode(unsubscribeQrRef.current, "unsubscribe_qr.png")}
                className="cursor-pointer mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                {s.downloadQR ?? "Download QR Code"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NewsLetter;
