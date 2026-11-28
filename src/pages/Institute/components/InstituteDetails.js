import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import Cookies from "js-cookie";
import Textbox from "../../../components/Textbox";
import Button from "../../../components/Button";
import Dropdown from "../../../components/Dropdown";
import Loading from "../../../components/Loading";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  getInstituteDetails,
  getUser,
  updateInstituteDetails,
  updateUser,
} from "../../../utils/apiServices";

export default function InstituteDetails() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
  } = useForm();
  const [loading, setLoading] = useState(true);
  const [savedInstituteName, setSavedInstituteName] = useState("");

  // Through the backend: the browser isn't signed in to Firebase, so reading
  // instituteDetails from Firestore directly was always refused.
  useEffect(() => {
    const uid = Cookies.get("uid");
    if (!uid) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    Promise.all([getUser(uid), getInstituteDetails(uid)])
      .then(([user, details]) => {
        if (cancelled) return;
        if (!user) toast.error("No user details found.");
        setValue("email", user?.email || "");
        const name = details?.instituteName || user?.instituteName || "";
        setValue("instituteName", name);
        setSavedInstituteName(user?.instituteName || "");
        setValue("instituteCode", details?.instituteCode || user?.instituteCode || "");
        if (details) {
          setValue("address", details.address || "");
          setValue("contactNumber", details.contactNumber || "");
          setValue("type", details.type || "");
        }
      })
      .catch((error) => {
        console.error("Error fetching details:", error);
        if (!cancelled) toast.error(error.message || "Failed to fetch details.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [setValue]);

  const onSubmit = async (data) => {
    const uid = Cookies.get("uid");
    if (!uid) {
      toast.error("User ID not found. Please log in again.");
      return;
    }
    try {
      await updateInstituteDetails(uid, {
        instituteName: data.instituteName,
        instituteCode: data.instituteCode,
        address: data.address,
        contactNumber: data.contactNumber,
        type: data.type,
        email: data.email,
      });
      // Keep the name on the admin's own profile in step.
      if (data.instituteName !== savedInstituteName) {
        await updateUser(uid, { instituteName: data.instituteName });
        setSavedInstituteName(data.instituteName);
      }
      toast.success("Institute details saved!");
    } catch (error) {
      console.error("Error saving institute details:", error);
      toast.error(error.message || "Failed to save institute details.");
    }
  };

  const onError = (errors, e) => {
    console.error("Form Error:", errors);
    toast.error("Errors in form!");
  };

  if (loading) return <Loading message="Loading institute details..." />;

  return (
    <>
      <div className="bg-white mt-3 px-2 md:px-4 py-4 shadow-md rounded">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-semibold leading-tight py-2">
            Enter Institute Details
          </h2>
          <form onSubmit={handleSubmit(onSubmit, onError)} className="mt-5">
            <div className="grid grid-cols-2 gap-4">
              <Textbox
                placeholder="Institute Name"
                label="Institute Name"
                type="text"
                className="w-full mb-4"
                register={register("instituteName", {
                  required: "Institute name is required",
                })}
                error={errors.instituteName?.message}
              />
              <Textbox
                placeholder="Institute Code"
                label="Institute Code"
                type="text"
                className="w-full mb-4"
                register={register("instituteCode")}
                readOnly={true}
                error={errors.instituteCode?.message}
              />
            </div>
            <div className="grid grid-cols-1 gap-4">
              <Textbox
                placeholder="Address"
                label="Address"
                type="text"
                className="w-full mb-4"
                register={register("address", {
                  required: "Address is required",
                })}
                error={errors.address?.message}
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Textbox
                placeholder="Contact Number"
                label="Contact Number"
                type="tel"
                className="w-full mb-4"
                register={register("contactNumber", {
                  required: "Contact number is required",
                  pattern: {
                    value: /^\d{10}$/,
                    message: "Contact number must be exactly 10 digits",
                  },
                })}
                error={errors.contactNumber?.message}
              />
              <Textbox
                placeholder="Email Address"
                label="Email Address"
                type="email"
                className="w-full mb-4"
                register={register("email")}
                readOnly={true}
                error={errors.email?.message}
              />
              <Dropdown
                placeholder="Type of Institute (e.g., College, High School, etc.)"
                label="Type of Institute"
                register={register("type", {
                  required: "Type of institute is required",
                })}
                options={[
                  { value: "university", label: "University" },
                  { value: "college", label: "College" },
                  { value: "school", label: "School" },
                  {
                    value: "vocational",
                    label: "Vocational Training Institute",
                  },
                  { value: "technical", label: "Technical Institute" },
                ]}
                error={errors.type?.message}
              />
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                label={isSubmitting ? "Saving..." : "Submit"}
                disabled={isSubmitting}
                className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
              />
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
