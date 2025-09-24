import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Image } from "@tauri-apps/api/image";
import { toast } from "react-hot-toast";
import { writeText, writeImage } from "@tauri-apps/plugin-clipboard-manager";
import { QRCodeCanvas } from "qrcode.react";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import html2canvas from "html2canvas";
import { Toaster } from 'react-hot-toast';


type QRItemType = { url: string; note: string };

const App = () => {
  const [items, setItems] = useState<QRItemType[]>([]);
  const [newUrl, setNewUrl] = useState("");
  const [newNote, setNewNote] = useState("");
  const [showSingleIndex, setShowSingleIndex] = useState<number | null>(null);

  // 启动时加载配置
  useEffect(() => {
    const loadItems = async () => {
      try {
        const saved: QRItemType[] = await invoke("load_items");
        setItems(saved);
      } catch (e) {
        console.log("读取失败或无文件", e);
      }
    };
    loadItems();
  }, []);

  const saveItems = async (updated: QRItemType[]) => {
    setItems(updated);
    await invoke("save_items", { items: updated });
  };

  const addItem = async () => {
    if (!newUrl) return;
    const updated = [...items, { url: newUrl, note: newNote }];
    setNewUrl("");
    setNewNote("");
    await saveItems(updated);
  };

  const deleteItem = async (index: number) => {
    const updated = items.filter((_, i) => i !== index);
    await saveItems(updated);
  };

  const onDragEnd = async (result: DropResult) => {
    if (!result.destination) return;
    const updated = Array.from(items);
    const [removed] = updated.splice(result.source.index, 1);
    updated.splice(result.destination.index, 0, removed);
    await saveItems(updated);
  };

  const copyUrl = async (url: string) => {
    await writeText(url);
    // await message("✅ 链接已复制");
    toast.success("链接已复制", {
      duration: 2000,
      icon: "✅",
    });
  };

  const copyQRCode = async (index: number) => {
    const el = document.getElementById(`qr-${index}`);
    if (!el) return;
    const canvas = await html2canvas(el);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const rgba = new Uint8Array(imageData.data.buffer);
    const image = await Image.new(rgba, canvas.width, canvas.height);
    await writeImage(image);
    // await message("✅ 二维码已复制到剪贴板");
    toast.success("二维码已复制", {
      duration: 2000,
      icon: "✅",
    });
  };

  const toggleSingleView = (index: number) => {
    setShowSingleIndex(showSingleIndex === index ? null : index);
  };

  const displayedItems = showSingleIndex !== null ? [items[showSingleIndex]] : items;

  return (
    <div style={{ padding: 16, maxWidth: 800, margin: "0 auto" }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <input
          style={{ flex: 2 }}
          placeholder="二维码 URL"
          value={newUrl}
          onChange={(e) => setNewUrl(e.target.value)}
        />
        <input
          style={{ flex: 1 }}
          placeholder="备注"
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
        />
        <button onClick={addItem}>➕ 新增</button>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="qr-droppable" direction="horizontal">
          {(provided) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: "16px",
              }}
            >
              {displayedItems.map((item, index) => {
                const realIndex = showSingleIndex !== null ? showSingleIndex : index;
                return (
                  <Draggable key={realIndex} draggableId={String(realIndex)} index={index}>
                    {(provided) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        {...provided.dragHandleProps}
                        style={{
                          position: "relative",
                          padding: 8,
                          border: "1px solid #ccc",
                          borderRadius: 8,
                          textAlign: "center",
                          ...provided.draggableProps.style,
                        }}
                      >
                        <div id={`qr-${realIndex}`}>
                          <QRCodeCanvas value={item.url} size={128} />
                        </div>
                        <div style={{ marginTop: 8 }}>{item.note}</div>

                        <div style={{ display: "flex", justifyContent: "center", gap: 4, marginTop: 4 }}>
                          <button onClick={() => copyUrl(item.url)}>复制链接</button>
                          <button onClick={() => copyQRCode(realIndex)}>复制二维码</button>
                          <button onClick={() => toggleSingleView(realIndex)}>
                            {showSingleIndex === realIndex ? "显示全部" : "单独显示"}
                          </button>
                        </div>

                        {!showSingleIndex && (
                          <button
                            onClick={() => deleteItem(realIndex)}
                            style={{
                              position: "absolute",
                              top: 4,
                              right: 4,
                              background: "red",
                              color: "white",
                              border: "none",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    )}
                  </Draggable>
                );
              })}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 2000,
          style: {
            borderRadius: '8px',
            background: '#333',
            color: '#fff',
            fontSize: '14px',
          },
        }}
      />
    </div>
  );
};

export default App;
