import os
import uuid
from typing import List
from PIL import Image
from app.core.logging import logger
from app.core.device import device_manager

try:
    from ultralytics import YOLO
except ImportError:
    YOLO = None

class ObjectDetectionService:
    def __init__(self):
        self.model = None
        self.device = device_manager.get_device()
        self.use_fp16 = device_manager.cuda_available

        if YOLO is not None:
            try:
                # Load YOLOv8 nano model on target device
                model_path = "yolov8n.pt" if os.path.exists("yolov8n.pt") else "yolov8n.pt"
                self.model = YOLO(model_path)
                logger.info(f"YOLOv8n object detection model loaded successfully on device: {self.device} (FP16={self.use_fp16}).")
            except Exception as e:
                logger.error(f"Failed to load YOLO model: {e}")

    def detect_and_crop(self, image_path: str, output_dir: str = None) -> List[str]:
        """
        Detects multiple prominent objects (product packages) in a single image.
        Crops them into separate images and returns the list of new image paths.
        If only one prominent object (or none) is found, returns the original image path.
        """
        if self.model is None:
            logger.warning("Object detection model not available. Returning original image.")
            return [image_path]

        try:
            # Run inference with hardware acceleration
            results = self.model(
                image_path, 
                conf=0.15, 
                device=self.device,
                half=self.use_fp16,
                verbose=False
            )
            
            # Extract bounding boxes and class IDs
            boxes_data = results[0].boxes
            boxes = boxes_data.xyxy.cpu().numpy()
            classes = boxes_data.cls.cpu().numpy() if boxes_data.cls is not None else [None] * len(boxes)
            
            if len(boxes) <= 1:
                logger.info("YOLO detected 1 or 0 prominent objects. No cropping needed.")
                return [image_path]
                
            img = Image.open(image_path)
            img_w, img_h = img.size
            img_area = img_w * img_h
            
            # COCO classes to ignore (furniture, person, clothing, floor)
            ignored_classes = {0, 56, 57, 59, 60, 61, 62} # person, chair, couch, bed, table, toilet, tv
            
            valid_boxes = []
            for i, box in enumerate(boxes):
                x1, y1, x2, y2 = box
                cls_id = int(classes[i]) if classes[i] is not None else -1
                if cls_id in ignored_classes:
                    continue
                    
                w = x2 - x1
                h = y2 - y1
                area = w * h
                
                # Must be at least 8% of image area, and occupy at least 30% of image height
                if area > img_area * 0.08 and h > img_h * 0.30:
                    valid_boxes.append(box)
                    
            if len(valid_boxes) <= 1:
                return [image_path]
                
            # Filter out overlapping boxes
            def compute_overlap(boxA, boxB):
                xA = max(boxA[0], boxB[0])
                yA = max(boxA[1], boxB[1])
                xB = min(boxA[2], boxB[2])
                yB = min(boxA[3], boxB[3])
                interArea = max(0, xB - xA) * max(0, yB - yA)
                
                boxAArea = (boxA[2] - boxA[0]) * (boxA[3] - boxA[1])
                boxBArea = (boxB[2] - boxB[0]) * (boxB[3] - boxB[1])
                
                smaller_area = min(boxAArea, boxBArea)
                if smaller_area == 0: return 0
                return interArea / smaller_area

            filtered_boxes = []
            for box in valid_boxes:
                keep = True
                for j, kept_box in enumerate(filtered_boxes):
                    if compute_overlap(box, kept_box) > 0.40:
                        keep = False
                        area1 = (box[2] - box[0]) * (box[3] - box[1])
                        area2 = (kept_box[2] - kept_box[0]) * (kept_box[3] - kept_box[1])
                        if area1 > area2:
                            filtered_boxes[j] = box
                        break
                if keep:
                    filtered_boxes.append(box)
                    
            valid_boxes = filtered_boxes
            if len(valid_boxes) <= 1:
                return [image_path]
                
            # We have multiple valid products! Let's crop them.
            if output_dir is None:
                output_dir = os.path.dirname(image_path)
                
            cropped_paths = []
            
            # Sort boxes left-to-right
            valid_boxes.sort(key=lambda b: b[0])
            
            logger.info(f"YOLO detected {len(valid_boxes)} distinct product packages! Cropping...")
            for i, box in enumerate(valid_boxes):
                x1, y1, x2, y2 = map(int, box)
                
                # Add a 5% margin around the crop
                margin_x = int((x2 - x1) * 0.05)
                margin_y = int((y2 - y1) * 0.05)
                
                x1 = max(0, x1 - margin_x)
                y1 = max(0, y1 - margin_y)
                x2 = min(img_w, x2 + margin_x)
                y2 = min(img_h, y2 + margin_y)
                
                crop_img = img.crop((x1, y1, x2, y2))
                
                filename = f"crop_{uuid.uuid4().hex[:8]}_{os.path.basename(image_path)}"
                out_path = os.path.join(output_dir, filename)
                crop_img.save(out_path)
                cropped_paths.append(out_path)
                
            return cropped_paths
            
        except Exception as e:
            logger.error(f"Error during YOLO object detection: {e}")
            return [image_path]

object_detection_service = ObjectDetectionService()
